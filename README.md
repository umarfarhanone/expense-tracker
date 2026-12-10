# Expense Tracker

A personal finance tracker in PKR. It tracks where money comes from (income sources), where it goes (bills and subscriptions, plus day-to-day spending), what is in the account now, and what will be there at the end of the month.

Built with React, TypeScript and Vite. Data is saved in the browser (localStorage). There is no server and no login.

## Run it

```powershell
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

```powershell
npm run build   # production build in dist/
```

## How it works

- **Current balance**: set it once to match your bank account (dashboard → Update). After that, every transaction you add moves it.
- **Income / Bills & Subscriptions**: planned money flows (monthly, weekly, yearly or one-time). They drive the "Expected on …" figure and the 6-month forecast.
- **Coming up**: tap **Paid** / **Received** when a planned item actually happens. This records a transaction and updates the balance.
- **Transactions**: one-off income and spending (groceries, fuel, a bonus).
- **Reports**: income vs expenses per month and spending by category, with a table view.
- **Settings**: theme, name, backup download/restore, sample data, erase.

## Project layout

```
src/
  lib/          data model, storage, scheduling, calculations (no UI)
  components/   layout, modals/forms, charts, small UI pieces
  pages/        Dashboard, Transactions, Income/Bills (RecurringPage), Reports, Settings
```

## Android app (later)

The app uses a HashRouter and plain browser storage, so it can be wrapped as an APK with [Capacitor](https://capacitorjs.com/) without code changes:

```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Expense Tracker" com.example.expensetracker --web-dir dist
npm run build
npx cap add android
npx cap open android
```
