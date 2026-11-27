import os
import sqlite3
import time

from flask import Flask, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(BASE, "leituras.db")
app = Flask(__name__, static_folder=None)


def conectar():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


def iniciar_banco():
    with conectar() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS leituras (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dispositivo TEXT NOT NULL,
                tipo TEXT NOT NULL,
                valor REAL NOT NULL,
                ts REAL NOT NULL
            )"""
        )
        con.execute("CREATE INDEX IF NOT EXISTS idx_ts ON leituras(ts)")


@app.post("/api/dados")
def receber_dados():
    d = request.get_json(silent=True) or {}

    try:
        dispositivo = str(d["dispositivo"])
        tipo = str(d["tipo"])
        valor = float(d["valor"])
    except (KeyError, TypeError, ValueError):
        return jsonify(erro="envie JSON com dispositivo, tipo e valor"), 400

    with conectar() as con:
        con.execute(
            "INSERT INTO leituras (dispositivo, tipo, valor, ts) VALUES (?,?,?,?)",
            (dispositivo, tipo, valor, time.time()),
        )

    return jsonify(ok=True), 201


@app.get("/api/leituras")
def listar_leituras():
    limite = min(int(request.args.get("limite", 500)), 5000)

    with conectar() as con:
        linhas = con.execute(
            "SELECT dispositivo, tipo, valor, ts FROM leituras ORDER BY ts DESC LIMIT ?",
            (limite,),
        ).fetchall()

    return jsonify([dict(l) for l in reversed(linhas)])

@app.get("/api/dispositivos")
def listar_dispositivos():
    with conectar() as con:
        linhas = con.execute(
            "SELECT dispositivo, MAX(ts) AS ultimo_envio "
            "FROM leituras GROUP BY dispositivo"
        ).fetchall()

    dispositivos = []

    for linha in linhas:
        tempo = time.time() - linha["ultimo_envio"]
        if tempo < 15:
            status = "online"
        else:
            status = "offline"

        dispositivos.append(
            {
                "dispositivo": linha["dispositivo"],
                "status": status,
                "ultimo_envio": linha["ultimo_envio"],
            }
        )

    return jsonify(dispositivos)

@app.get("/")
def index():
    return send_from_directory(os.path.join(BASE, "frontend"), "index.html")


@app.get("/<path:arquivo>")
def estaticos(arquivo):
    return send_from_directory(os.path.join(BASE, "frontend"), arquivo)


if __name__ == "__main__":
    iniciar_banco()
    app.run(host="0.0.0.0", port=5000)
