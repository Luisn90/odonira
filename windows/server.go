package main

import (
	"crypto/rand"
	"database/sql"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"mime"
	_ "modernc.org/sqlite"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"time"
)

//go:embed web/*
var ui embed.FS

//go:embed grammar.txt
var words string

var capture http.HandlerFunc

func serve(dir string, run func(string, []byte) string) (string, func(), error) {
	db, err := sql.Open("sqlite", filepath.Join(dir, "consulta.sqlite"))
	if err != nil {
		return "", nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec("CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, data TEXT NOT NULL)"); err != nil {
		db.Close()
		return "", nil, err
	}
	l, err := net.Listen("tcp4", "127.0.0.1:39761")
	if err != nil {
		l, err = net.Listen("tcp4", "127.0.0.1:0")
	}
	if err != nil {
		db.Close()
		return "", nil, err
	}
	host := l.Addr().String()
	prefix := "/" + rand.Text() + "/"
	mime.AddExtensionType(".mjs", "text/javascript")
	root, _ := fs.Sub(ui, "web")
	files := http.StripPrefix(prefix, http.FileServer(http.FS(root)))
	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host || !strings.HasPrefix(r.URL.Path, prefix) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
		key := strings.TrimPrefix(r.URL.Path, prefix)
		if key != "db" && key != "hear" && key != "ask" && key != "capture" {
			files.ServeHTTP(w, r)
			return
		}
		if r.Method != "POST" || r.Header.Get("Origin") != "http://"+host || r.Header.Get("X-Odonira") != "1" {
			http.Error(w, "Origen inválido", 403)
			return
		}
		if key == "capture" {
			if capture == nil {
				http.NotFound(w, r)
				return
			}
			capture(w, r)
			return
		}
		max := map[string]int64{"db": 16 << 20, "ask": 2048, "hear": 512000}
		b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, max[key]))
		if e != nil {
			http.Error(w, "Tamaño", 413)
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		if key != "db" {
			fmt.Fprint(w, run(key, b))
			return
		}
		if len(b) == 0 {
			var data string
			err := db.QueryRow("SELECT data FROM workspace WHERE id=1").Scan(&data)
			if err == sql.ErrNoRows {
				data = "null"
			} else if err != nil {
				http.Error(w, "Lectura", 500)
				return
			}
			fmt.Fprint(w, data)
			return
		}
		var check struct{ List []json.RawMessage }
		if json.Unmarshal(b, &check) != nil || len(check.List) == 0 {
			http.Error(w, "Datos", 400)
			return
		}
		if _, e = db.Exec("INSERT OR REPLACE INTO workspace VALUES(1,?)", string(b)); e != nil {
			http.Error(w, "Escritura", 500)
			return
		}
	})
	s := &http.Server{Handler: h, ReadHeaderTimeout: 4 * time.Second}
	go s.Serve(l)
	return "http://" + host + prefix, func() { s.Close(); db.Close() }, nil
}
