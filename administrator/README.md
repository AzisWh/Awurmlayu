# Awurawurun Administrator

Laravel monolith for the Awurawurun admin dashboard. The React + TypeScript UI is served through Inertia; Laravel handles web requests, sessions, and persistence. MySQL is the configured database. The Laravel React starter kit supplies authentication pages and account settings.

## Local setup

Configure the `DB_*` values in `.env` for your local MySQL account. The current local database name is `awurawurun`.

```sh
composer install
npm install
php artisan migrate
```

Run `php artisan serve` in one terminal and `npm run dev` in another.

For a production frontend bundle, run `npm run build`.

## Stage 1 scope

This project currently contains the Laravel and Inertia foundation only. Community, schedule, event, registration, attendance, and versioned API modules are planned for later stages.
