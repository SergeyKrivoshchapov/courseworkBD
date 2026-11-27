package tests

import (
	"bytes"
	"careerapp/internal/service"
	"encoding/base64"
	"image"
	"image/color"
	"image/png"
	"strings"
	"testing"
)

func TestPDFPNG(t *testing.T) {
	im := image.NewRGBA(image.Rect(0, 0, 20, 10))
	im.Set(1, 1, color.RGBA{255, 0, 0, 255})
	var b bytes.Buffer
	if e := png.Encode(&b, im); e != nil {
		t.Fatal(e)
	}
	url := "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
	p, e := service.ChartBytes(url, "pdf")
	if e != nil || !strings.HasPrefix(string(p), "%PDF-1.4") {
		t.Fatalf("PDF: %v", e)
	}
	r, e := service.ChartBytes(url, "png")
	if e != nil || !bytes.Equal(r, b.Bytes()) {
		t.Fatalf("PNG: %v", e)
	}
}
