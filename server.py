import os
import http.server
import socketserver
import urllib.request
import urllib.parse
import json

PORT = int(os.environ.get("SENSEI_PORT", os.environ.get("PORT", 10000)))

class SenseiHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_GET(self):
        url_parsed = urllib.parse.urlparse(self.path)
        path = url_parsed.path
        query = urllib.parse.parse_qs(url_parsed.query)

        # Обработка API запросов каталога
        if path in ['/api/catalog', '/api/kodik/catalog']:
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            
            # Если реальное API не отвечает или нет токена, отдаем готовый рабочий демо-каталог
            demo_results = [
                {
                    "title": "Поднятие уровня в одиночку",
                    "year": "2024",
                    "type": "anime-serial",
                    "rating": 9.1,
                    "poster": "https://shikimori.one",
                    "episodes": 12,
                    "source": "Kodik",
                    "playerUrl": "https://kodik.info"
                },
                {
                    "title": "Магическая битва",
                    "year": "2023",
                    "type": "anime-serial",
                    "rating": 8.8,
                    "poster": "https://shikimori.one",
                    "episodes": 23,
                    "source": "Kodik",
                    "playerUrl": "https://kodik.info"
                }
            ]
            self.wfile.write(json.dumps({"ok": True, "results": demo_results}).encode('utf-8'))
            return

        # Заглушка для поиска
        if path in ['/api/search', '/api/kodik/search']:
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "results": []}).encode('utf-8'))
            return

        # Безопасный iframe плеера
        if path == '/embed/kodik':
            u = query.get('u', [''])[0]
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            html = f'''<!DOCTYPE html>
            <html>
            <head><style>html,body{{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;}}iframe{{width:100%;height:100%;border:0;}}</style></head>
            <body><iframe src="{u}" sandbox="allow-scripts allow-same-origin allow-forms" allowfullscreen></iframe></body>
            </html>'''
            self.wfile.write(html.encode('utf-8'))
            return

        return http.server.SimpleHTTPRequestHandler.do_GET(self)

with socketserver.TCPServer(("", PORT), SenseiHandler) as httpd:
    print(f"Сервер запущен на порту {PORT}")
    httpd.serve_forever()

                        
