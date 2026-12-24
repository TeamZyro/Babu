#!/usr/bin/env python3
# Static server for the built site (dist/) + tiny short-link API.
# Python stdlib port of server.js for hosts where the Node buildpack
# fails:  python3 server.py
# Listens on 0.0.0.0:$PORT as hosting panels expect.
#
# API (works at root and under a hosting path prefix like
# /harshmanjjhi/babu-love — routes are matched by suffix):
#   POST /api/pages        { design } -> { id, storage }
#   GET  /api/pages/:id    -> { id, design, storage } | 404
#   GET  /api/health       -> { ok, storage }
#   GET  /api/config       -> { supabaseUrl, supabaseAnonKey } (env
#        SUPABASE_URL / SUPABASE_ANON_KEY; publishable key public-safe hai,
#        service-role key kabhi yahan mat rakho.)
#
# Storage: MongoDB (MONGO_URI env + pymongo) first, then per-page JSON
# files on disk (pages-data/, survives a plain restart), memory only as
# last resort. Health honestly reports "mongo" / "disk" / "memory".
import base64
import json
import math
import os
import re
import secrets
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dist')
PORT = int(os.environ.get('PORT') or 3000)
MAX_BODY = 16 * 1024 * 1024  # 16 MB

TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.woff2': 'font/woff2',
}

# ---------- storage ----------
_memory = {}
_memory_lock = threading.Lock()
_pages_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pages-data')
_mongo_coll = None
_kind = 'memory'

_uri = os.environ.get('MONGO_URI') or os.environ.get('MONGODB_URI')
if _uri:
    try:
        from pymongo import MongoClient
        _mongo_coll = MongoClient(_uri, serverSelectionTimeoutMS=5000).get_default_database()['pages']
        _mongo_coll.create_index('_id')
        _kind = 'mongo'
    except Exception as e:
        print('Mongo unavailable, falling back:', type(e).__name__)
        _mongo_coll = None
if _kind != 'mongo':
    try:
        os.makedirs(_pages_dir, exist_ok=True)
        _kind = 'disk'
    except Exception:
        _kind = 'memory'


def storage_kind():
    return _kind


def save_page(page_id, design):
    if _kind == 'mongo':
        try:
            _mongo_coll.insert_one({'_id': page_id, 'design': design,
                                    'createdAt': datetime.now()})
            return True
        except Exception:
            return False  # duplicate id -> caller retries with a new id
    if _kind == 'disk':
        path = os.path.join(_pages_dir, page_id + '.json')
        with _memory_lock:
            if os.path.exists(path):
                return False
            tmp = path + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                json.dump(design, f)
            os.replace(tmp, path)
            return True
    with _memory_lock:
        if page_id in _memory:
            return False
        _memory[page_id] = {'design': design, 'createdAt': datetime.now()}
        return True


def load_page(page_id):
    if _kind == 'mongo':
        hit = _mongo_coll.find_one({'_id': page_id})
        return hit['design'] if hit else None
    if _kind == 'disk':
        path = os.path.join(_pages_dir, page_id + '.json')
        try:
            with open(path, encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return None
    with _memory_lock:
        hit = _memory.get(page_id)
        return hit['design'] if hit else None


# ---------- validation ----------
class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def s(v, max_len, field):
    if v is None:
        return ''
    if not isinstance(v, str):
        raise ApiError(400, f'{field} is not valid.')
    if len(v) > max_len:
        raise ApiError(400, f'{field} is too long.')
    return v


def get(obj, key):
    """JS optional-chaining property access: obj?.key"""
    if isinstance(obj, dict):
        return obj.get(key)
    return None


def js_number(v):
    """Approximate JS Number(v) for JSON values; NaN when not numeric."""
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        t = v.strip()
        if t == '':
            return 0
        try:
            return float(t)
        except ValueError:
            return float('nan')
    return float('nan')


def date_parseable(v):
    """Approximate JS Date.parse(v) validity for ISO-ish date strings."""
    t = v.strip()
    try:
        datetime.fromisoformat(t.replace('Z', '+00:00'))
        return True
    except ValueError:
        pass
    for fmt in ('%Y-%m-%d', '%d/%m/%Y', '%m/%d/%Y', '%d-%m-%Y',
                '%Y/%m/%d', '%d %b %Y', '%d %B %Y', '%b %d, %Y', '%B %d, %Y'):
        try:
            datetime.strptime(t, fmt)
            return True
        except ValueError:
            continue
    return False


def validate_music_file(value):
    if value is None or value == '':
        return ''
    if not isinstance(value, str) or len(value) > 8500000:
        raise ApiError(400, 'The music file is too large — please use an MP3 file up to 6 MB.')
    if not re.fullmatch(
            r'data:audio/(mpeg|mp3|mp4|x-m4a|aac|ogg|wav|webm|flac);base64,[A-Za-z0-9+/=]+',
            value):
        raise ApiError(400, 'The music file format is not supported — please use MP3, M4A, OGG or WAV.')
    return value


def clean_design(raw):
    if not isinstance(raw, dict):
        raise ApiError(400, 'Design not found.')
    name = s(raw.get('name'), 60, 'Name').strip()
    if not name:
        raise ApiError(400, 'Name is required.')

    photos_in = raw.get('photos', [])
    if not isinstance(photos_in, list) or len(photos_in) > 10:
        raise ApiError(400, 'You can add up to 10 photos.')
    photos = []
    for i, p in enumerate(photos_in):
        if p is None or not isinstance(p, (dict, list)):
            raise ApiError(400, f'Photo {i + 1} is not valid.')
        src = s(get(p, 'src'), 1800000, f'Photo {i + 1}')
        if src and not re.fullmatch(r'data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+', src):
            raise ApiError(400, f'Photo {i + 1} has an unsupported format.')
        photos.append({
            'src': src,
            'caption': s(get(p, 'caption'), 120, 'Caption'),
            'date': s(get(p, 'date'), 40, 'Date'),
            'note': s(get(p, 'note'), 300, 'Note'),
        })

    letters_in = raw.get('letters', [])
    if not isinstance(letters_in, list) or len(letters_in) > 10:
        raise ApiError(400, 'You can add up to 10 letters.')
    letters = [{
        'title': s(get(l, 'title'), 120, 'Letter title'),
        'body': s(get(l, 'body'), 3000, 'Letter'),
    } for l in letters_in]
    letters = [l for l in letters if l['title'].strip() or l['body'].strip()]

    reasons_in = raw.get('reasons', [])
    if not isinstance(reasons_in, list) or len(reasons_in) > 120:
        raise ApiError(400, 'You can add up to 120 reasons.')
    reasons = [r for r in (s(r, 200, 'Reason') for r in reasons_in) if r.strip()]

    meeting_date = s(raw.get('meetingDate'), 40, 'Meeting date')
    if meeting_date and not date_parseable(meeting_date):
        raise ApiError(400, 'Meeting date is not valid.')

    valentine_types = ['rose-day', 'propose-day', 'chocolate-day', 'teddy-day',
                       'promise-day', 'hug-day', 'kiss-day', 'valentine-day']
    seasonal_types = ['christmas', 'new-year']
    type_ = raw.get('type') if raw.get('type') in (
        ['birthday', 'friendship', 'anniversary'] + seasonal_types + valentine_types) else 'love'
    # Special key only for Love Museum / Birthday / Anniversary; strip it
    # (and the hint) for every other type.
    needs_key = type_ in ('love', 'birthday', 'anniversary')
    password = s(raw.get('password'), 64, 'Special key').strip() if needs_key else ''
    if needs_key and not password:
        raise ApiError(400, 'Special key is required.')

    age = ''
    if raw.get('age') is not None and raw.get('age') != '':
        age = js_number(raw.get('age'))
        if not float(age).is_integer() or age < 1 or age > 120:
            raise ApiError(400, 'Age is not valid.')
        age = int(age)
    birthday_date = s(raw.get('birthdayDate'), 40, 'Birthday date')
    if birthday_date and not date_parseable(birthday_date):
        raise ApiError(400, 'Birthday date is not valid.')

    years = ''
    if raw.get('years') is not None and raw.get('years') != '':
        years = js_number(raw.get('years'))
        if not float(years).is_integer() or years < 1 or years > 80:
            raise ApiError(400, 'Anniversary years is not valid.')
        years = int(years)

    def date_field(v, field):
        d = s(v, 40, field)
        if d and not date_parseable(d):
            raise ApiError(400, f'{field} is not valid.')
        return d

    since_date = date_field(raw.get('sinceDate'), 'Friends since date')
    together_since = date_field(raw.get('togetherSince'), 'Together since date')

    milestones_in = raw.get('milestones', [])
    if not isinstance(milestones_in, list) or len(milestones_in) > 8:
        raise ApiError(400, 'You can add up to 8 milestones.')
    milestones = [{
        'title': s(get(m, 'title'), 120, 'Milestone title'),
        'body': s(get(m, 'body'), 3000, 'Milestone'),
    } for m in milestones_in]
    milestones = [m for m in milestones if m['title'].strip() or m['body'].strip()]

    quiz_in = raw.get('quiz', [])
    if not isinstance(quiz_in, list) or len(quiz_in) > 8:
        raise ApiError(400, 'You can add up to 8 game questions.')
    quiz = []
    for i, item in enumerate(quiz_in):
        if item is None or not isinstance(item, (dict, list)):
            raise ApiError(400, f'Question {i + 1} is not valid.')
        wrong_in = get(item, 'wrong')
        if not isinstance(wrong_in, list):
            wrong_in = [get(item, 'wrong1'), get(item, 'wrong2')]
        quiz.append({
            'q': s(get(item, 'q'), 160, 'Question'),
            'correct': s(get(item, 'correct'), 120, 'Correct answer'),
            'wrong': [
                s(wrong_in[0] if len(wrong_in) > 0 else None, 120, 'Wrong option'),
                s(wrong_in[1] if len(wrong_in) > 1 else None, 120, 'Wrong option'),
            ],
            'punishment': s(get(item, 'punishment'), 200, 'Punishment line'),
            'hint': s(get(item, 'hint'), 200, 'Hint line'),
        })
    quiz = [q for q in quiz if q['q'].strip() and q['correct'].strip()]

    theme_raw = raw.get('theme')
    design = {
        'type': type_,
        'quiz': quiz,
        'name': name,
        'creatorName': s(raw.get('creatorName'), 60, 'Your name').strip(),
        'password': password,
        'hint': s(raw.get('hint'), 120, 'Hint') if needs_key else '',
        'signOff': s(raw.get('signOff'), 80, 'Sign-off'),
        'photos': photos,
        'letters': letters,
        'reasons': reasons,
        'meetingDate': meeting_date,
        'age': age,
        'birthdayDate': birthday_date,
        # Theme ids are kebab-case slugs; a pattern accepts existing themes
        # and Valentine Week theme ids without an allowlist edit per theme.
        'theme': theme_raw if isinstance(theme_raw, str) and re.fullmatch(
            r'[a-z][a-z0-9-]{0,29}', theme_raw)
            else 'sunny-yellow' if type_ == 'friendship'
            else 'rose-gold' if type_ == 'anniversary' else 'pink-gold',
        'welcomeMessage': s(raw.get('welcomeMessage'), 500, 'Welcome message'),
        'giftMessage': s(raw.get('giftMessage'), 500, 'Gift message'),
        'sinceDate': since_date,
        'promiseMessage': s(raw.get('promiseMessage'), 500, 'Promise message'),
        'years': years,
        'togetherSince': together_since,
        'vowMessage': s(raw.get('vowMessage'), 500, 'Vow message'),
        'milestones': milestones,
        'music': raw.get('music') if raw.get('music') in (
            'piano', 'musicbox', 'violin', 'lofi', 'none') else 'piano',
        'musicFile': validate_music_file(raw.get('musicFile')),
        'musicName': s(raw.get('musicName'), 120, 'Music name'),
        'finalMessage': s(raw.get('finalMessage'), 2000, 'Final message'),
    }
    surprise = raw.get('surprise')
    if isinstance(surprise, (dict, list)):
        design['surprise'] = {
            'message': s(get(surprise, 'message'), 500, 'Surprise message'),
            'button': s(get(surprise, 'button'), 80, 'Surprise button'),
            'final': s(get(surprise, 'final'), 2000, 'Surprise final'),
        }
    # Valentine Week (and any future type) extra fields — e.g. roseColour,
    # accessory, promiseText: preserve unknown fields safely with caps.
    # Plain strings/numbers/booleans and note-card/string lists only;
    # reserved and prototype-polluting keys are never copied, nested
    # objects are dropped, and oversized values are rejected like the
    # explicitly validated fields above.
    reserved = {
        'type', 'name', 'creatorName', 'password', 'hint', 'signOff', 'age',
        'birthdayDate', 'theme', 'welcomeMessage', 'giftMessage', 'sinceDate',
        'promiseMessage', 'years', 'togetherSince', 'vowMessage', 'milestones',
        'quiz', 'photos', 'letters', 'reasons', 'music', 'musicFile', 'musicName',
        'meetingDate', 'finalMessage', 'surprise',
        '__proto__', 'constructor', 'prototype',
    }
    extra_count = 0
    for key, value in raw.items():
        if key in reserved or value is None:
            continue
        if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9]{0,29}', key):
            continue
        extra_count += 1
        if extra_count > 24:
            raise ApiError(400, 'This design has too many extra fields.')
        if isinstance(value, str):
            design[key] = s(value, 2000, 'Extra field')
        elif isinstance(value, bool):
            design[key] = value
        elif isinstance(value, (int, float)):
            if not math.isfinite(value):
                raise ApiError(400, 'An extra field is not valid.')
            design[key] = value
        elif isinstance(value, list):
            if len(value) > 12:
                raise ApiError(400, 'You can add up to 12 notes.')
            notes = []
            for item in value:
                if isinstance(item, str):
                    notes.append(s(item, 500, 'Note'))
                elif isinstance(item, dict):
                    notes.append({
                        'title': s(item.get('title'), 120, 'Note title'),
                        'body': s(item.get('body'), 3000, 'Note'),
                    })
                else:
                    raise ApiError(400, 'A note is not valid.')
            design[key] = [
                n for n in notes
                if (n.strip() if isinstance(n, str)
                    else n['title'].strip() or n['body'].strip())
            ]
        # nested objects are dropped, never stored
    return design


# ---------- helpers ----------
ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'  # no look-alikes


def make_id(length=7):
    return ''.join(ID_ALPHABET[b % len(ID_ALPHABET)]
                   for b in secrets.token_bytes(length))


_og_png = None


def og_png_bytes():
    """WhatsApp/social preview image, parsed from src/og-image.js."""
    global _og_png
    if _og_png is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'src', 'og-image.js')
        with open(path, encoding='utf-8') as f:
            text = f.read()
        b64 = ''.join(re.findall(r"'([A-Za-z0-9+/=]+)'", text))
        _og_png = base64.b64decode(b64)
    return _og_png


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'BabuPython/1.0'

    # -- response helpers --
    def send_body(self, status, body, content_type, cache_control=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        if cache_control:
            self.send_header('Cache-Control', cache_control)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_json(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False,
                          separators=(',', ':')).encode('utf-8')
        self.send_body(status, body, 'application/json; charset=utf-8',
                       'no-store')

    def read_body(self):
        try:
            length = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            length = 0
        if length > MAX_BODY:
            # drain (discarding) so the client gets a clean 413
            remaining = min(length, MAX_BODY * 4)
            while remaining > 0:
                chunk = self.rfile.read(min(65536, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
            if length > MAX_BODY * 4:
                self.close_connection = True
            raise ApiError(413, 'The design is too large — please use smaller photos or a smaller music file (music up to 6 MB, and fewer photos).')
        return self.rfile.read(length).decode('utf-8') if length else ''

    # -- API --
    def handle_api(self, page_id):
        if page_id == 'config' and self.command == 'GET':
            return self.send_json(200, {
                'supabaseUrl': os.environ.get('SUPABASE_URL')
                    or 'https://haegsvgjzfwnhbyganms.supabase.co',
                'supabaseAnonKey': os.environ.get('SUPABASE_ANON_KEY') or '',
            })
        if page_id == 'health' and self.command == 'GET':
            return self.send_json(200, {'ok': True, 'storage': storage_kind()})
        if not page_id and self.command == 'POST':
            try:
                payload = json.loads(self.read_body())
            except ApiError:
                raise
            except Exception:
                raise ApiError(400, 'Could not read the data.')
            design = clean_design(get(payload, 'design'))
            for _ in range(8):
                new_id = make_id()
                if save_page(new_id, design):
                    return self.send_json(201, {'id': new_id,
                                                'storage': storage_kind()})
            raise ApiError(500, 'Could not create the link. Please try again.')
        if page_id and self.command == 'GET':
            design = load_page(page_id)
            if not design:
                return self.send_json(404, {'error': 'This link was not found.'})
            return self.send_json(200, {'id': page_id, 'design': design,
                                        'storage': storage_kind()})
        return self.send_json(405, {'error': 'Method not allowed.'})

    # -- static files --
    # The SPA is served for /, /create and /s/:id (also under a hosting
    # prefix). Built assets are referenced relatively (./assets/...), so an
    # asset request may arrive as /s/assets/x.js or
    # /harshmanjjhi/babu-love/s/assets/x.js — extract the /assets/ suffix.
    def serve_static(self, url_path):
        file_path = None
        asset_at = url_path.find('/assets/')
        if asset_at >= 0:
            rest = os.path.normpath(url_path[asset_at + len('/assets/'):])
            rest = re.sub(r'^(\.\.[/\\])+', '', rest)
            file_path = os.path.join(ROOT, 'assets', rest)
        elif re.search(r'\.[a-z0-9]+$', url_path, re.IGNORECASE):
            candidate = os.path.join(ROOT, url_path.split('/')[-1])
            if os.path.isfile(candidate):
                file_path = candidate
        if not file_path:
            file_path = os.path.join(ROOT, 'index.html')  # SPA fallback
        with open(file_path, 'rb') as f:
            body = f.read()
        is_asset = file_path.startswith(os.path.join(ROOT, 'assets'))
        ext = os.path.splitext(file_path)[1]
        self.send_body(
            200, body, TYPES.get(ext, 'application/octet-stream'),
            'public, max-age=31536000, immutable' if is_asset else 'no-cache')

    def dispatch(self):
        try:
            url_path = unquote(urlsplit(self.path).path)
            api = re.search(r'(?:^|/)api/pages(?:/([A-Za-z0-9_-]{1,32}))?/?$',
                            url_path)
            health = re.search(r'(?:^|/)api/health/?$', url_path)
            config = re.search(r'(?:^|/)api/config/?$', url_path)
            if api or health or config:
                self.handle_api('config' if config else
                                'health' if health else api.group(1))
                return
            if re.search(r'(?:^|/)og\.png$', url_path) and \
                    self.command in ('GET', 'HEAD'):
                self.send_body(200, og_png_bytes(), 'image/png',
                               'public, max-age=86400')
                return
            if self.command not in ('GET', 'HEAD'):
                return self.send_json(405, {'error': 'Method not allowed.'})
            self.serve_static(url_path)
        except ApiError as err:
            self.send_json(err.status, {'error': err.message})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as err:  # noqa: BLE001 - mirror server.js catch-all
            print(err, flush=True)
            try:
                self.send_body(500, b'Build missing. Run: npm run build',
                               'text/plain')
            except Exception:
                pass

    do_GET = dispatch
    do_HEAD = dispatch
    do_POST = dispatch
    do_PUT = dispatch
    do_PATCH = dispatch
    do_DELETE = dispatch
    do_OPTIONS = dispatch


def main():
    server = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    server.daemon_threads = True
    print(f'Babu site running on http://0.0.0.0:{PORT}', flush=True)
    print(f'Storage: {storage_kind()}', flush=True)
    if storage_kind() == 'memory':
        print('WARNING: short links stay in memory and will be lost on restart.',
              flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
