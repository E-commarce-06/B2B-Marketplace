import type { Cart, Country, PaymentMethod } from "@spree/sdk";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/et/en/checkout/cart_nomethods",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/contexts/CheckoutContext", () => ({
  useCheckout: () => ({ setSummaryContent: vi.fn() }),
}));

vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({ cart: null }),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "cust_1", email: "buyer@example.com" },
    loading: false,
  }),
}));

vi.mock("@/components/checkout/AddressSection", () => ({
  AddressSection: () => <div data-testid="address-section" />,
}));

vi.mock("@/components/checkout/DeliveryMethodSection", () => ({
  DeliveryMethodSection: () => <div data-testid="delivery-section" />,
}));

vi.mock("@/components/checkout/PurchaseOrderSection", () => ({
  PurchaseOrderSection: () => null,
}));

vi.mock("@/components/policy/PolicyConsent", () => ({
  PolicyConsent: () => null,
}));

vi.mock("@/components/checkout/StripePaymentForm", () => ({
  StripePaymentForm: () => null,
  confirmWithSavedCard: vi.fn(),
}));

vi.mock("@/components/checkout/AdyenPaymentForm", () => ({
  AdyenPaymentForm: () => null,
}));

vi.mock("@/components/checkout/PayPalPaymentForm", () => ({
  PayPalPaymentForm: () => null,
}));

vi.mock("@/lib/data/credit-cards", () => ({
  getCreditCards: () => Promise.resolve([]),
}));

vi.mock("@/lib/data/addresses", () => ({
  updateAddress: vi.fn(),
}));

const getCheckoutOrder = vi.fn();
const updateOrderAddresses = vi.fn();
vi.mock("@/lib/data/checkout", () => ({
  applyCode: vi.fn(),
  getCheckoutOrder: (...args: unknown[]) => getCheckoutOrder(...args),
  removeDiscountCode: vi.fn(),
  removeGiftCard: vi.fn(),
  selectDeliveryRate: vi.fn(),
  updateCartPoNumber: vi.fn(),
  updateOrderAddresses: (...args: unknown[]) => updateOrderAddresses(...args),
}));

vi.mock("@/lib/data/companies", () => ({
  adoptSoleStandingCompany: vi.fn(),
  getCartAddresses: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/data/cookies", () => ({
  isAuthenticated: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/data/countries", () => ({
  getCountry: vi.fn().mockResolvedValue({ states: [] }),
}));

vi.mock("@/lib/data/markets", () => ({
  getMarketCountries: vi.fn().mockResolvedValue({ data: [] }),
  resolveMarket: vi.fn().mockResolvedValue(null),
}));

const createDirectPayment = vi.fn();
vi.mock("@/lib/data/payment", () => ({
  completeCheckoutOrder: vi.fn(),
  completeCheckoutPaymentSession: vi.fn(),
  createCheckoutPaymentSession: vi.fn(),
  createDirectPayment: (...args: unknown[]) => createDirectPayment(...args),
  getCheckoutPaymentSession: vi.fn(),
  updateCheckoutPaymentSession: vi.fn(),
}));

import { CheckoutPageContent } from "../CheckoutPageContent";

describe("CheckoutPageContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  const baseCart = {
    id: "cart_nomethods",
    number: "R123",
    email: "buyer@example.com",
    currency: "ETB",
    total: "23955.00",
    amount_due: "23955.00",
    items: [
      {
        id: "li_1",
        quantity: 1,
        name: "Test product",
        price: "23955.00",
        display_price: "ETB 23,955.00",
        total: "23955.00",
        display_total: "ETB 23,955.00",
      },
    ],
    fulfillments: [],
    payment_methods: [],
    requirements: [],
  } as unknown as Cart;

  it("does not stay stuck in processing when Place Order is clicked with no payment methods available", async () => {
    getCheckoutOrder.mockResolvedValue(baseCart);

    render(
      <CheckoutPageContent
        cartId={baseCart.id}
        urlCountry="et"
        initialData={{
          cart: baseCart,
          countries: [{ iso: "ET", name: "Ethiopia" } as unknown as Country],
          isAuthenticated: true,
          selectableAddresses: [],
        }}
      />,
    );

    const submitButton = screen.getByRole("button", { name: "placeOrder" });
    expect(submitButton).toBeEnabled();

    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getAllByText("noPaymentMethods").length).toBeGreaterThan(1);
    });

    const buttonAfter = screen.getByRole("button", { name: "placeOrder" });
    expect(buttonAfter).toBeEnabled();
    expect(screen.queryByText("processing")).not.toBeInTheDocument();
  });

  it("clears processing and shows the returned error when payment submission fails", async () => {
    const directMethod = {
      id: "pm_check",
      name: "Check",
      type: "check",
      session_required: false,
    } as unknown as PaymentMethod;
    const cartWithCheck = {
      ...baseCart,
      payment_methods: [directMethod],
      shipping_eq_billing_address: true,
    } as unknown as Cart;

    getCheckoutOrder.mockResolvedValue(cartWithCheck);
    updateOrderAddresses.mockResolvedValue({
      success: true,
      cart: cartWithCheck,
    });
    createDirectPayment.mockResolvedValue({
      success: false,
      error: "Payment declined",
    });

    render(
      <CheckoutPageContent
        cartId={cartWithCheck.id}
        urlCountry="et"
        initialData={{
          cart: cartWithCheck,
          countries: [{ iso: "ET", name: "Ethiopia" } as unknown as Country],
          isAuthenticated: true,
          selectableAddresses: [],
        }}
      />,
    );

    const submitButton = screen.getByRole("button", { name: "placeOrder" });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getAllByText("Payment declined").length).toBeGreaterThan(0);
    });

    expect(screen.getByRole("button", { name: "placeOrder" })).toBeEnabled();
    expect(screen.queryByText("processing")).not.toBeInTheDocument();
  });
});
