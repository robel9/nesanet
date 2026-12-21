# Nesanet Studio — Influencer Clothing E-Commerce & Delivery Platform

A production-ready, multi-portal clothing e-commerce, order confirmation, inventory, and delivery management platform built with **Next.js (TypeScript + Tailwind CSS)**, **Django + Django REST Framework + Django Channels (WebSockets)**, **PostgreSQL**, and **Redis**.

## Architecture

- **`backend/`** — Centralized Django 5.1 + DRF + SimpleJWT + Channels (Daphne ASGI) + PostgreSQL + Redis service (`http://localhost:8200`).
- **`frontend/customer/`** — Customer Web Application (`http://localhost:3200`).
- **`frontend/delivery/`** — Mobile-First Delivery Personnel Web Application (`http://localhost:3201`).
- **`frontend/admin/`** — Admin & Store Management Web Application (`http://localhost:3202`).

## Core Workflows & Security

- **RBAC & 6 Staff Roles**: `Super Admin`, `Store Manager`, `Order Manager`, `Store Worker`, `Delivery Manager`, `Delivery Worker` with database-backed `Permission` records and a Super Admin permission matrix (`/admin/roles`).
- **Strict Delivery Isolation**: Delivery workers can only view and act on their own assigned deliveries (`/api/delivery/assignments/`). Admin endpoints return `403 Forbidden`.
- **Confirmation-Gated Dispatch**: Orders cannot be assigned to a delivery worker until reviewed and confirmed by authorized store staff (`POST /api/admin/orders/<id>/assign-delivery/` enforces order status).
- **Transaction-Safe Inventory**: Per-variant (`size` + `color`) stock uses `select_for_update()` locking on checkout to prevent overselling, reserving stock on order placement and finalizing on delivery (or releasing on cancellation/rejection).
- **Real-Time WebSockets**: Live order notifications in Admin & Delivery apps (`ws/notifications/?token=...`) and live customer order tracking updates (`ws/orders/<order_number>/`).
- **External Channel Adapters**: SMS, Telegram, and WhatsApp notification dispatchers in `backend/apps/notifications/services.py` check environment credentials honestly and never fabricate external delivery success when unconfigured.

## Quick Start

### 1. Environment Setup
```bash
cp .env.example .env
```

### 2. Start Backend, PostgreSQL & Redis (Docker)
```bash
docker compose up -d --build postgres redis backend
```
This automatically runs `makemigrations`, `migrate`, `seed_data`, and starts Daphne ASGI on port `8200`.

- **Swagger API Documentation**: `http://localhost:8200/api/docs/`
- **OpenAPI Schema**: `http://localhost:8200/api/schema/`

### 3. Start the Three Frontend Applications
Open three terminals (or run via background tasks):
```bash
# Terminal 1 - Customer Storefront (http://localhost:3200)
cd frontend/customer && npm install && npm run dev

# Terminal 2 - Delivery Personnel Portal (http://localhost:3201)
cd frontend/delivery && npm install && npm run dev

# Terminal 3 - Admin & Store Management (http://localhost:3202)
cd frontend/admin && npm install && npm run dev
```

## Development Accounts (Seeded Automatically)

| Role | Username | Phone | Password | Portal |
|---|---|---|---|---|
| Super Admin (Influencer) | `nesanet_admin` | `+251911000001` | `Nesanet123!` | Admin (`:3202/admin/login`) |
| Store Manager | `store_manager` | `+251911000002` | `Staff123!` | Admin (`:3202/admin/login`) |
| Order Manager | `order_manager` | `+251911000003` | `Staff123!` | Admin (`:3202/admin/login`) |
| Store Worker | `store_worker` | `+251911000004` | `Staff123!` | Admin (`:3202/admin/login`) |
| Delivery Manager | `delivery_manager` | `+251911000005` | `Staff123!` | Admin (`:3202/admin/login`) |
| Delivery Worker 1 | `rider_abebe` | `+251911000006` | `Delivery123!` | Delivery (`:3201/delivery/login`) |
| Delivery Worker 2 | `rider_dawit` | `+251911000007` | `Delivery123!` | Delivery (`:3201/delivery/login`) |
| Customer | `+251911000008` | `+251911000008` | `Customer123!` | Customer (`:3200/account/login`) |

## Running Backend Integration Tests
```bash
docker compose exec backend python manage.py test
```
