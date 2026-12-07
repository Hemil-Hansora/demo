import { authenticateUser, registerUser, verifyToken } from "./src/user-auth";
import { calculateCartSummary, sortItemsByPrice } from "./src/cart-calculator";

const user = registerUser("alice@example.com", "password123");
const session = authenticateUser("alice@example.com", "password123");

if (session) {
  console.log("Authenticated:", verifyToken(session.token), "for", user.email);
}

const items = [
  { sku: "BOOK-1", name: "TypeScript Handbook", unitPrice: 29.99, quantity: 1 },
  { sku: "PEN-2", name: "Gel Pen Pack", unitPrice: 4.99, quantity: 3 },
];

console.log("Sorted:", sortItemsByPrice(items));
console.log("Summary:", calculateCartSummary(items, "SAVE10"));
