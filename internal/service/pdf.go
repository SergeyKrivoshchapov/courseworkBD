package service

import (
	"bytes"
	"encoding/base64"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"os"
	"strconv"
	"strings"
)

// ChartBytes validates a bounded canvas data URL and creates PNG or single-page A4 PDF.
func ChartBytes(dataURL, kind string) ([]byte, error) {
	if !strings.HasPrefix(dataURL, "data:image/png;base64,") {
		return nil, errors.New("ожидается график PNG")
	}
	raw, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(dataURL, "data:image/png;base64,"))
	if err != nil {
		return nil, err
	}
	if len(raw) > 12*1024*1024 {
		return nil, errors.New("график превышает 12 МБ")
	}
	if kind == "png" {
		return raw, nil
	}
	if kind != "pdf" {
		return nil, errors.New("поддерживается PNG или PDF")
	}
	img, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	var jpg bytes.Buffer
	if err = jpeg.Encode(&jpg, img, &jpeg.Options{Quality: 92}); err != nil {
		return nil, err
	}
	w, h := img.Bounds().Dx(), img.Bounds().Dy()
	if w < 1 || h < 1 {
		return nil, errors.New("пустой график")
	}
	pageW, pageH := 595.0, 842.0
	scale := min(530.0/float64(w), 740.0/float64(h))
	dw, dh := float64(w)*scale, float64(h)*scale
	stream := fmt.Sprintf("q %.2f 0 0 %.2f %.2f %.2f cm /I Do Q", dw, dh, (pageW-dw)/2, (pageH-dh)/2)
	objects := [][]byte{
		[]byte("<< /Type /Catalog /Pages 2 0 R >>"),
		[]byte("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
		[]byte("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>"),
		append([]byte(fmt.Sprintf("<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length %d >>\nstream\n", w, h, jpg.Len())), append(jpg.Bytes(), []byte("\nendstream")...)...),
		[]byte(fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", len(stream), stream)),
	}
	var doc bytes.Buffer
	doc.WriteString("%PDF-1.4\n")
	offsets := []int{0}
	for i, obj := range objects {
		offsets = append(offsets, doc.Len())
		doc.WriteString(strconv.Itoa(i+1) + " 0 obj\n")
		doc.Write(obj)
		doc.WriteString("\nendobj\n")
	}
	xref := doc.Len()
	doc.WriteString(fmt.Sprintf("xref\n0 %d\n0000000000 65535 f \n", len(objects)+1))
	for _, v := range offsets[1:] {
		doc.WriteString(fmt.Sprintf("%010d 00000 n \n", v))
	}
	doc.WriteString(fmt.Sprintf("trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF", len(objects)+1, xref))
	return doc.Bytes(), nil
}
func SaveBytes(path string, data []byte) error {
	if path == "" {
		return errors.New("путь не выбран")
	}
	return os.WriteFile(path, data, 0600)
}
