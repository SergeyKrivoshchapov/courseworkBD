package main

import (
	"careerapp/internal/service"
	"context"
	"embed"
	"errors"
	"fmt"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"io"
	"os"
	"path/filepath"
	"strings"
)

//go:embed all:frontend/dist
var frontend embed.FS

type DesktopApp struct {
	ctx         context.Context
	service     *service.Service
	config      connectionConfig
	configError error
}

func NewDesktopApp() *DesktopApp {
	config, err := readConnectionConfig()
	return &DesktopApp{service: service.New(), config: config, configError: err}
}
func (a *DesktopApp) startup(ctx context.Context) { a.ctx = ctx }
func (a *DesktopApp) Register(user, password, role, approver, approvalPassword string) error {
	if a.configError != nil {
		return a.configError
	}
	c := a.config
	return a.service.Register(c.host, c.port, c.database, c.ssl, user, password, role, approver, approvalPassword)
}
func (a *DesktopApp) Login(user, pass string) (service.LoginInfo, error) {
	if a.configError != nil {
		return service.LoginInfo{}, a.configError
	}
	c := a.config
	info, err := a.service.Login(c.host, c.port, c.database, user, pass, c.ssl)
	if err == nil {
		runtime.WindowSetMinSize(a.ctx, 920, 640)
		runtime.WindowSetSize(a.ctx, 1350, 850)
		runtime.WindowCenter(a.ctx)
	}
	return info, err
}
func (a *DesktopApp) Logout() {
	a.service.Logout()
	runtime.WindowUnmaximise(a.ctx)
	runtime.WindowSetMinSize(a.ctx, 420, 460)
	runtime.WindowSetSize(a.ctx, 460, 550)
	runtime.WindowCenter(a.ctx)
}
func (a *DesktopApp) ReportSQL(name string) (string, error)      { return a.service.ReportSQL(name) }
func (a *DesktopApp) Assign() (service.AssignmentSummary, error) { return a.service.Assign() }
func (a *DesktopApp) AttachConsent(id string) (bool, error) {
	path, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title:   "Выбрать скан согласия",
		Filters: []runtime.FileFilter{{DisplayName: "PDF, PNG, JPEG", Pattern: "*.pdf;*.png;*.jpg;*.jpeg"}},
	})
	if err != nil || path == "" {
		return false, err
	}
	f, err := os.Open(path)
	if err != nil {
		return false, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return false, err
	}
	if !info.Mode().IsRegular() {
		return false, errors.New("выберите обычный файл")
	}
	b, err := io.ReadAll(io.LimitReader(f, service.ConsentLimit+1))
	if err != nil {
		return false, err
	}
	return true, a.service.AttachConsent(id, filepath.Base(path), b)
}
func (a *DesktopApp) SaveConsent(id string) (bool, error) {
	name, body, err := a.service.Consent(id)
	if err != nil {
		return false, err
	}
	path, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{Title: "Сохранить скан", DefaultFilename: name})
	if err != nil || path == "" {
		return false, err
	}
	return true, service.SaveBytes(path, body)
}
func (a *DesktopApp) Menu() ([]service.MenuItem, error)            { return a.service.Menu() }
func (a *DesktopApp) Meta(table string) (service.TableMeta, error) { return a.service.Meta(table) }
func (a *DesktopApp) Read(table, search, sort string, desc bool, limit, offset int) (service.QueryResponse, error) {
	return a.service.Read(table, search, sort, desc, limit, offset)
}
func (a *DesktopApp) ReadTable(table string, query service.TableQuery, limit, offset int) (service.QueryResponse, error) {
	return a.service.ReadTable(table, query, limit, offset)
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
func (a *DesktopApp) ExportCSV(columns []string, rows []map[string]any) (bool, error) {
	return a.ExportSpreadsheet("csv", columns, rows)
}
func (a *DesktopApp) ExportSpreadsheet(format string, columns []string, rows []map[string]any) (bool, error) {
	body, err := a.service.ExportSpreadsheet(format, columns, rows)
	if err != nil {
		return false, err
	}
	return a.saveSpreadsheet(format, body)
}
func (a *DesktopApp) ExportTable(table string, query service.TableQuery, format string) (bool, error) {
	body, err := a.service.ExportTable(table, query, format)
	if err != nil {
		return false, err
	}
	return a.saveSpreadsheet(format, body)
}
func (a *DesktopApp) saveSpreadsheet(format string, body []byte) (bool, error) {
	label := strings.ToUpper(format)
	path, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Сохранить " + label,
		DefaultFilename: "export." + format,
		Filters:         []runtime.FileFilter{{DisplayName: label, Pattern: "*." + format}},
	})
	if err != nil || path == "" {
		return false, err
	}
	if filepath.Ext(path) == "" {
		path += "." + format
	}
	return true, service.SaveBytes(path, body)
}
func (a *DesktopApp) ExportChart(name, dataURL, kind string) (bool, error) {
	b, e := service.ChartBytes(dataURL, kind)
	if e != nil {
		return false, e
	}
	name = filepath.Base(name)
	path, e := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{Title: "Экспорт диаграммы", DefaultFilename: fmt.Sprintf("%s.%s", name, kind)})
	if e != nil {
		return false, e
	}
	if path == "" {
		return false, nil
	}
	return true, service.SaveBytes(path, b)
}
func main() {
	app := NewDesktopApp()
	if e := wails.Run(&options.App{Title: "Профориентационные мероприятия", Width: 460, Height: 550, MinWidth: 420, MinHeight: 460, AssetServer: &assetserver.Options{Assets: frontend}, OnStartup: app.startup, Bind: []interface{}{app}}); e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
