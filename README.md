# Enterprise Order & Checkout Processing Engine

A modular, event-driven TypeScript engine for handling e-commerce order lifecycles, stock reservations, discount calculations, and notification dispatching.

## Features

- **Order Management**: Lifecycle state transitions (`pending`, `completed`, `cancelled`, `refunded`).
- **Inventory Service**: Stock reservation, deduction, and automatic restocking with simulated latency.
- **Pricing & Discounts**: Support for percentage discounts, fixed vouchers, BOGO (Buy-One-Get-One), and tiered shipping fees.
- **Notification Dispatcher**: Confirmation delivery for placed orders and external audit logging.
- **Type-Safe Domain**: Strict TypeScript interfaces and domain models.

## Project Structure

```
.
├── src/
│   ├── index.ts                     # Module entry point and runnable demo
│   ├── types/
│   │   └── index.ts                 # Domain models (Order, Customer, Discounts, Inventory)
│   └── services/
│       ├── discount.service.ts      # Discount calculation & promo code validation
│       ├── inventory.service.ts     # Stock reservation and restocking
│       ├── notification.service.ts  # Notification dispatch & event tracking
│       └── order.service.ts         # Orchestration & lifecycle management
├── tests/
│   └── order.test.ts                # Unit and integration test suite
├── package.json
└── tsconfig.json
```

## Getting Started

### Prerequisites
- Node.js 18+ (tested on Node 22/24)

### Running the Demo
```bash
# Compile and run with ts-node or npx tsx
npx tsx src/index.ts
```

### Running Tests
```bash
npx tsx --test tests/order.test.ts
```
