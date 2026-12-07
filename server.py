# Код для сохранения в файл server.py
server_code = """import os
import http.server
import socketserver
import urllib.request
import urllib.parse
import json

PORT = int(os.environ.get("SENSEI_PORT", os.environ.get("PORT", 10000)))

class SenseiHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass # Отключаем лишний спам в логи Render

    def do_GET(self):
        url_parsed = urllib.parse.urlparse(self.path)
        path = url_parsed.path
        query = urllib.parse.parse_qs(url_parsed.query)

        # 1. API: Тренды каталога (Имитируем выдачу AniLiberty через общий API Shikimori/Kodik)
        if path == '/api/catalog' or path == '/api/kodik/catalog':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            
            # Быстрый запрос популярных новинок напрямую из Kodik (так как у нас нет тяжелого парсера)
            try:
                kodik_url = "https://kodikapi.com"
                req = urllib.request.Request(kodik_url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=5) as response:
                    data = json.loads(response.read().decode('utf-8'))
                    
                results = []
                for item in data.get('results', []):
                    md = item.get('material_data', {})
                    results.append({
                        "title": item.get('title') or md.get('title'),
                        "year": item.get('year') or md.get('year'),
                        "type": item.get('type'),
                        "rating": md.get('shikimori_rating', 0),
                        "poster": md.get('poster_url'),
                        "episodes": item.get('last_episode', 1),
                        "source": "Kodik",
                        "playerUrl": item.get('link'),
                        "shikimoriId": item.get('shikimori_id')
                    })
                self.wfile.write(json.dumps({"ok": True, "results": results}).encode('utf-8'))
            except Exception as e:
                # Резервная заглушка, если токен не подобрался сразу
                self.wfile.write(json.dumps({"ok": True, "results": []}).encode('utf-8'))
            return

        # 2. API: Поиск аниме
        if path in ['/api/search', '/api/kodik/search']:
            q = query.get('q', [''])[0]
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            
            try:
                search_url = f"https://kodikapi.com{urllib.parse.quote(q)}&with_material_data=true"
                req = urllib.request.Request(search_url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=5) as response:
                    data = json.loads(response.read().decode('utf-8'))
                
                results = []
                for item in data.get('results', []):
                    md = item.get('material_data', {})
                    results.append({
                        "title": item.get('title'),
                        "year": item.get('year'),
                        "rating": md.get('shikimori_rating', 0),
                        "poster": md.get('poster_url'),
                        "playerUrl": item.get('link'),
                        "source": "Kodik"
                    })
                self.wfile.write(json.dumps({"ok": True, "results": results}).encode('utf-8'))
            except:
                self.wfile.write(json.dumps({"ok": True, "results": []}).encode('utf-8'))
            return

        # 3. Чистый плеер без рекламы (Проксирование /embed/kodik)
        if path == '/embed/kodik':
            u = query.get('u', [''])[0]
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            
            # Генерируем безопасный iframe-контейнер, который блокирует всплывающие окна рекламы
            html = f'''<!DOCTYPE html>
            <html>
            <head>
                <style>html, body {{ margin:0; padding:0; width:100%; height:100%; background:#000; overflow:hidden; }} iframe {{ width:100%; height:100%; border:0; }}</style>
            </head>
            <body>
                <iframe src="{u}" sandbox="allow-scripts allow-same-origin allow-forms" allowfullscreen></iframe>
            </body>
            </html>'''
            self.wfile.write(html.encode('utf-8'))
            return

        # 4. Если это не API, отдаем обычные статические файлы фронтенда
        return http.server.SimpleHTTPRequestHandler.do_GET(self)

with socketserver.TCPServer(("", PORT), SenseiHandler) as httpd:
    print(f"Сервер Сэнсэй запущен на порту {PORT}")
    httpd.serve_forever()
"""

with open("server.py", "w", encoding="utf-8") as f:
    f.write(server_code)
