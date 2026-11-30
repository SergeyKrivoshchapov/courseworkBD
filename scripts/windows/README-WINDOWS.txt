CareerEvent 2.0 · Windows x64

БЫСТРЫЙ ЗАПУСК

1. Извлеките весь архив в папку пользователя. Сохраните структуру sql и plugins.
2. Убедитесь, что установлен Microsoft Edge WebView2 Runtime.
3. При наличии папки pgsql лаунчер запустит локальный PostgreSQL без Docker.
   Если папки pgsql нет, запустите Docker Desktop или извлеките её из архива
   PostgreSQL 17 Windows x64 Binaries (ссылка ниже).
4. Дважды щёлкните Launch-CareerEvent.cmd. Запускайте от обычного пользователя.
5. Войдите как manager_user с паролем, напечатанным в открывшемся окне.
   Лаунчер сохраняет пароль демонстрационных ролей в локальном файле .env.

Другие логины с тем же первоначальным демонстрационным паролем:
coordinator_user, registrar_user, volunteer_user, teacher_user, reader_user,
admin_user. Для самостоятельной регистрации нажмите «Зарегистрироваться».
У нового пользователя доступен каталог занятий. При смене пароля используйте
новый пароль для соответствующего логина. Значение в .env остаётся начальным.

В комплекте с pgsql первый запуск создаёт БД в
%LOCALAPPDATA%\CareerEventDemo\database и открывает порт 15433 только локально.
Stop-Database.cmd останавливает PostgreSQL. Записи сохраняются.
В варианте Docker используется том Compose и локальный порт 5433.

Если порт занят, задайте свободный CAREER_DB_PORT в .env до запуска нового
локального экземпляра. Для уже работающего сервера сначала остановите его.
Если автономный запуск завершился ошибкой, смотрите сообщение лаунчера и
%LOCALAPPDATA%\CareerEventDemo\postgres.log. При частичной первой установке
сохраните резервную копию и используйте новую папку данных или исправьте
схему вручную. Не удаляйте базу с введёнными записями.

ОТДЕЛЬНЫЕ КОМПОНЕНТЫ

WebView2 Runtime (Microsoft):
https://developer.microsoft.com/microsoft-edge/webview2/
Если сервер PostgreSQL сообщает об отсутствующей VCRUNTIME DLL, установите
Microsoft Visual C++ Redistributable x64:
https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist

Официальные бинарные файлы PostgreSQL для Windows от EDB:
https://www.enterprisedb.com/download-postgresql-binaries
Версия приложенного автономного сервера: PostgreSQL 17.9 x64.
Архив поставщика: https://get.enterprisedb.com/postgresql/postgresql-17.9-1-windows-x64-binaries.zip
В комплекте использованы исходные компоненты bin, lib, share, doc.
Уведомление о лицензии: pgsql/doc/src/sgml/html/legalnotice.html

Интерфейс и доступ к БД проверены в Linux и Chromium с PostgreSQL.
EXE и все DLL кросс-собраны для x64. Запуск на Windows требует проверки.
