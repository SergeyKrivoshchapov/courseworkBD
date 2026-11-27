package main

import (
	"careerapp/internal/service"
	"context"
	"embed"
	"fmt"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"os"
	"path/filepath"
)

//go:embed all:frontend/dist
var frontend embed.FS

type DesktopApp struct {
	ctx     context.Context
	service *service.Service
}

func NewDesktopApp() *DesktopApp                  { return &DesktopApp{service: service.New()} }
func (a *DesktopApp) startup(ctx context.Context) { a.ctx = ctx }
func (a *DesktopApp) Login(host, port, name, user, pass, ssl string) (service.LoginInfo, error) {
	return a.service.Login(host, port, name, user, pass, ssl)
}
func (a *DesktopApp) Logout()                                      { a.service.Logout() }
func (a *DesktopApp) Menu() ([]service.MenuItem, error)            { return a.service.Menu() }
func (a *DesktopApp) Meta(table string) (service.TableMeta, error) { return a.service.Meta(table) }
func (a *DesktopApp) Read(table, search, sort string, desc bool, limit, offset int) (service.QueryResponse, error) {
	return a.service.Read(table, search, sort, desc, limit, offset)
}
func (a *DesktopApp) Write(table, action string, values, key map[string]any) error {
	return a.service.Write(table, action, values, key)
}
func (a *DesktopApp) RunReport(name string) (service.QueryResponse, error) {
	return a.service.RunReport(name)
}
func (a *DesktopApp) RunSQL(query string) (service.QueryResponse, error) {
	return a.service.RunSQL(query)
}
func (a *DesktopApp) Analytics(start, end string) (service.Dashboard, error) {
	return a.service.Analytics(start, end)
}
func (a *DesktopApp) ChangePassword(old, updated string) error {
	return a.service.ChangePassword(old, updated)
}
func (a *DesktopApp) ExportCSV(columns []string, rows []map[string]any) error {
	b, e := a.service.ExportCSV(columns, rows)
	if e != nil {
		return e
	}
	path, e := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{Title: "Сохранить CSV", DefaultFilename: "export.csv", Filters: []runtime.FileFilter{{DisplayName: "CSV", Pattern: "*.csv"}}})
	if e != nil {
		return e
	}
	return service.SaveBytes(path, b)
}
func (a *DesktopApp) ExportChart(name, dataURL, kind string) error {
	b, e := service.ChartBytes(dataURL, kind)
	if e != nil {
		return e
	}
	name = filepath.Base(name)
	path, e := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{Title: "Экспорт диаграммы", DefaultFilename: fmt.Sprintf("%s.%s", name, kind)})
	if e != nil {
		return e
	}
	return service.SaveBytes(path, b)
}
func main() {
	app := NewDesktopApp()
	if e := wails.Run(&options.App{Title: "CareerEvent • Профориентационное мероприятие", Width: 1350, Height: 850, MinWidth: 920, MinHeight: 640, AssetServer: &assetserver.Options{Assets: frontend}, OnStartup: app.startup, Bind: []interface{}{app}}); e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
