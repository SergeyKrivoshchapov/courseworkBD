package service

import (
	"encoding/hex"
	"errors"
	"mime"
	"net/http"
	"path/filepath"
)

const ConsentLimit = 8 * 1024 * 1024

func (s *Service) AttachConsent(id, filename string, body []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.checkTable("participant", "update"); err != nil {
		return err
	}
	switch http.DetectContentType(body) {
	case "application/pdf", "image/jpeg", "image/png":
	default:
		return errors.New("допустимы PDF, JPEG и PNG")
	}
	if len(body) > ConsentLimit {
		return errors.New("скан должен быть не больше 8 МБ")
	}
	filename = filepath.Base(filename)
	if len([]rune(filename)) > 255 {
		return errors.New("слишком длинное имя файла")
	}
	err := s.conn.Exec(`INSERT INTO public.participant_consent(participant_id,filename,content) VALUES($1,$2,decode($3,'hex'))
		ON CONFLICT(participant_id) DO UPDATE SET filename=EXCLUDED.filename,content=EXCLUDED.content`,
		id, filename, hex.EncodeToString(body))
	if err == nil {
		s.audit("consent attached user=" + s.username)
	}
	return err
}

func (s *Service) Consent(id string) (string, []byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.checkTable("participant", "update"); err != nil {
		return "", nil, err
	}
	r, err := s.conn.Query(`SELECT filename,encode(content,'hex') AS content FROM public.participant_consent WHERE participant_id=$1`, id)
	if err != nil {
		return "", nil, err
	}
	if len(r.Rows) == 0 {
		return "", nil, errors.New("к записи ещё не прикреплён файл")
	}
	b, err := hex.DecodeString(as(r.Rows[0]["content"]))
	name := filepath.Base(as(r.Rows[0]["filename"]))
	m := http.DetectContentType(b)
	if MIME := mime.TypeByExtension(filepath.Ext(name)); MIME != m {
		ext := map[string]string{"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png"}
		name = "consent" + ext[m]
	}
	return name, b, err
}
