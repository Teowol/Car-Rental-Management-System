# SmartRent

SmartRent is a car rental web app built with React, Express and MySQL. Browse cars, check availability for your dates and manage a rental from booking to return.

## Features

- **Guests** can filter cars by price, seats, transmission or fuel type and see alternatives when a car is unavailable.
- **Customers** can save cars with private notes, book or cancel rentals, and track payments and loyalty points.
- **Administrators** can manage vehicles, update reservations, edit customer details and issue simulated refunds.

Prices are in Turkish lira (TRY). Payments and refunds are simulated. The app collects no card details and makes no real charges.

## Run locally

Start Docker Desktop with Linux containers. From the project root, open PowerShell and create a local configuration file.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

For a new installation, set `DB_PASSWORD` and `DB_ROOT_PASSWORD` in `.env`. Then start the services and load the sample cars.

```powershell
docker compose up --build -d --wait
docker compose exec -T server npm run db:seed
```

Open [SmartRent](http://localhost:5173) and select a car to check rental dates. Create an account to book it or use the demo accounts below.

Migrations run automatically at startup. To stop the app and keep your data, run `docker compose stop`. If startup fails, check `docker compose logs --tail 50` and the [API health endpoint](http://localhost:3000/api/health).

## Optional demo accounts

With the app running, choose a demo password of 12–128 characters. This command creates a customer, an administrator and sample rentals.

```powershell
$password = Read-Host 'Choose a demo password' -AsSecureString
$env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
try {
  docker compose exec -T -e DEMO_PASSWORD server npm run db:seed-demo
} finally {
  Remove-Item Env:DEMO_PASSWORD
  $password = $null
}
```

Use the password you chose for either account.

| Account | Try it |
| --- | --- |
| `demo.customer@example.test` | Complete the eligible rental in **My bookings** and check your loyalty points. |
| `demo.admin@example.test` | Update a vehicle price and check that existing bookings keep their original price. |

## Project structure

- [client](client/) contains the React interface and Vite configuration.
- [server](server/) contains the Express API, business logic and tests.
- [database](database/) contains MySQL migrations and sample data.
