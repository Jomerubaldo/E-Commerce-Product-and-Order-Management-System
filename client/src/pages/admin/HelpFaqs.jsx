import { useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  CircleHelp,
  LifeBuoy,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PageHeader from "@/components/admin/PageHeader";
import { useAuthStore } from "@/store/authStore";

const faqSections = [
  {
    id: "getting-started",
    title: "Getting started",
    icon: BookOpen,
    faqs: [
      {
        question: "What can admin and staff accounts access?",
        answer:
          "Both roles can use the Dashboard, Products, Categories, Inventory, Orders, Reviews, and this Help & FAQs page. Administrators also have Customers & users, Reports, and Audit Trail. Back-office accounts cannot use the customer storefront, cart, checkout, or account pages.",
      },
      {
        question: "Why can't I shop using an admin or staff account?",
        answer:
          "Admin and staff accounts are for managing the store. Use a customer account for browsing the shop, adding items to a cart, and placing orders.",
      },
      {
        question: "Why are some sidebar links missing?",
        answer:
          "The sidebar is filtered by role. Staff accounts do not see Customers, Reports, or Audit Trail, and destructive delete controls are hidden. Administrators have full back-office access.",
      },
    ],
  },
  {
    id: "orders-payments",
    title: "Orders & payments",
    icon: ShoppingBag,
    faqs: [
      {
        question: "How do I update an order status?",
        answer:
          "Open Orders, choose View on an order, then move it through the allowed status flow: PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED. Cancelling is allowed from PENDING, CONFIRMED, or PROCESSING. Cancelling an order returns its items to stock and updates the payment status.",
      },
      {
        question: "How do I verify a GCash payment?",
        answer:
          "Open Orders → View and go to the GCash payment verification section. Check the uploaded proof, then use Mark verified, Mark rejected, or Mark paid. Payments are demo-only and verified manually; there is no real payment gateway.",
      },
      {
        question: "Why can't I mark a GCash payment as paid?",
        answer:
          "GCash payments must be VERIFIED before they can be marked PAID. If the order was cancelled, payment status updates are also blocked. Only valid status transitions are allowed.",
      },
      {
        question: "When does verifying a payment confirm the order?",
        answer:
          "If the order is still PENDING, verifying the payment or marking it paid automatically moves the order to CONFIRMED. The status change is recorded in the Audit Trail with the acting admin or staff account.",
      },
      {
        question: "Who can cancel an order?",
        answer:
          "A customer can cancel their own order only while it is PENDING. Admin and staff accounts can cancel through the order status update from PENDING, CONFIRMED, or PROCESSING.",
      },
    ],
  },
  {
    id: "catalog-inventory",
    title: "Products, categories & inventory",
    icon: Package,
    faqs: [
      {
        question: "Should I delete or deactivate a product or category?",
        answer:
          "Use product status (ACTIVE, INACTIVE, ARCHIVED) or toggle a category inactive instead of deleting. Deletes are admin-only and can be blocked when records are still referenced by orders or products.",
      },
      {
        question: "How do I adjust stock?",
        answer:
          "Open Inventory and record a movement: STOCK_IN adds stock, STOCK_OUT subtracts stock, and ADJUSTMENT sets the stock to the quantity you enter. SALE and RETURN movements are created automatically when orders are placed or cancelled. Each movement records the actor and reason.",
      },
      {
        question: "How do I add variants or product images?",
        answer:
          "Open Products and edit the product to manage its variants and images. Admin and staff can add and edit these records; deleting them is admin-only. Image uploads require Cloudinary to be configured on the server.",
      },
      {
        question: "Who can delete products, variants, images, or categories?",
        answer:
          "Only administrators. Staff accounts can add, edit, and change status or active flags, but delete controls are hidden and the API returns 403 for delete requests.",
      },
    ],
  },
  {
    id: "reviews",
    title: "Reviews",
    icon: MessageSquare,
    faqs: [
      {
        question: "How do I moderate reviews?",
        answer:
          "Open Reviews, search for a product, customer, or comment, and use the delete button to remove an inappropriate review. Deleting a review is permanent and is available to both admin and staff accounts.",
      },
      {
        question: "Why can't I see an edit button for reviews?",
        answer:
          "The Reviews page supports viewing and deleting only. Editing reviews is not available in the back-office interface.",
      },
      {
        question: "Who can submit product reviews?",
        answer:
          "Only customers who have received a delivered order for that product can submit a review. Admin and staff accounts cannot post reviews.",
      },
    ],
  },
  {
    id: "accounts-access",
    title: "Accounts & access",
    icon: Users,
    faqs: [
      {
        question: "Why can't staff change their own password?",
        answer:
          "Staff passwords are administrator-managed. Staff accounts have no self-service password form, and password changes through the profile API are rejected. Ask an administrator to reset the password from Customers & users → Edit user.",
      },
      {
        question: "Can staff register themselves as staff?",
        answer:
          "No. Public registration always creates a CUSTOMER account. Staff accounts must be created by an administrator from Customers & users and assigned the STAFF role.",
      },
      {
        question: "How do I create a staff account?",
        adminOnly: true,
        answer:
          "Go to Customers & users and add a user with the Staff role. The password must follow the strong password policy, and the account can log in once it is active.",
      },
      {
        question: "Why can't I delete a user?",
        adminOnly: true,
        answer:
          "Users with order history cannot be deleted; deactivate the account instead. You also cannot delete your own account or the last active administrator.",
      },
      {
        question: "Which delete actions are admin-only?",
        adminOnly: true,
        answer:
          "Product, variant, image, category, order, user, and payment deletes are admin-only. Direct payment edits are also admin-only. Review deletion remains available to admin and staff for moderation.",
      },
    ],
  },
  {
    id: "reports-audit",
    title: "Reports & audit trail",
    icon: BarChart3,
    adminOnly: true,
    faqs: [
      {
        question: "Where can I see sales reports and export CSV?",
        answer:
          "Open Reports, choose a date range, and review the sales summary, daily revenue, and top products. Use Export CSV to download the selected period. Reports and CSV export are admin-only.",
      },
      {
        question: "What does the Audit Trail show?",
        answer:
          "Audit Trail has two read-only tabs: Order status shows every order status change with the from/to status, actor, and timestamp; Inventory shows stock movements with product/variant, quantity, reason, actor, and timestamp. You can search and paginate both tabs.",
      },
      {
        question: "Can audit records be edited or deleted?",
        answer:
          "No. Audit Trail is a read-only view of system-generated audit records. Order status history is written by database triggers and inventory movements are recorded by inventory and order services. There are no edit or delete controls on the page.",
      },
      {
        question: "Can staff see the Audit Trail?",
        answer:
          "No. Audit Trail is administrator-only. It is hidden from the staff sidebar, the route redirects staff back to the dashboard, and the API returns 403 for non-admin accounts.",
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    icon: LifeBuoy,
    faqs: [
      {
        question: "I see a friendly error such as 'We couldn't load this right now'.",
        answer:
          "Refresh the page and try again. If the problem continues, check that the backend API is running and that your account is still active. Technical details are logged to the browser console with the prefix [JCM Store].",
      },
      {
        question: "Why was I sent back to the login page or dashboard?",
        answer:
          "Expired or invalid sessions return you to the login page. Back-office accounts are redirected to the admin dashboard when they try to open customer storefront routes, and customers are redirected away from /admin pages.",
      },
      {
        question: "Why can't I upload a payment proof or product image?",
        answer:
          "Payment proofs are uploaded by customers on their GCash payment, not from the admin panel. Product image uploads require Cloudinary configuration on the server. Check that the file is an allowed image and is within the upload size limit.",
      },
    ],
  },
];

export default function HelpFaqs() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const [search, setSearch] = useState("");

  const visibleSections = useMemo(
    () =>
      faqSections
        .filter((section) => !section.adminOnly || isAdmin)
        .map((section) => ({
          ...section,
          faqs: section.faqs
            .filter((faq) => !faq.adminOnly || isAdmin)
            .map((faq) => ({
              ...faq,
              adminOnly: Boolean(section.adminOnly || faq.adminOnly),
            })),
        }))
        .filter((section) => section.faqs.length > 0),
    [isAdmin],
  );

  const query = search.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!query) return visibleSections;

    return visibleSections
      .map((section) => ({
        ...section,
        faqs: section.faqs.filter((faq) =>
          `${section.title} ${faq.question} ${faq.answer}`
            .toLowerCase()
            .includes(query),
        ),
      }))
      .filter((section) => section.faqs.length > 0);
  }, [visibleSections, query]);

  const visibleCount = visibleSections.reduce(
    (total, section) => total + section.faqs.length,
    0,
  );
  const filteredCount = filteredSections.reduce(
    (total, section) => total + section.faqs.length,
    0,
  );

  return (
    <div>
      <PageHeader
        title="Help & FAQs"
        description="Quick answers and reminders for using the JCM Store back office."
      />

      <Card className="mb-6">
        <CardContent className="flex items-start gap-3 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-medium">
              {isAdmin ? "Administrator access" : "Staff access"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isAdmin
                ? "You can manage all back-office tools, including customers/users, reports, audit trail, and admin-only deletes."
                : "You can manage day-to-day products, categories, inventory, orders, payments, and reviews. Customers/users, reports, audit trail, deletes, and staff passwords are admin-only."}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9 pr-9"
            placeholder="Search help topics"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search help topics"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <p className="text-sm text-muted-foreground sm:ml-auto">
          {query
            ? `${filteredCount} of ${visibleCount} FAQs`
            : `${visibleCount} FAQs`}
        </p>
      </div>

      {filteredSections.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <CircleHelp className="size-8 text-muted-foreground" />
            <div>
              <p className="font-medium">No FAQs match your search.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different keyword or clear the search.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setSearch("")}>
              Clear search
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {filteredSections.map((section) => {
            const Icon = section.icon;

            return (
              <Card key={section.id}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="size-4 text-muted-foreground" />
                    {section.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y border-t">
                    {section.faqs.map((faq) => (
                      <details key={faq.question} className="group">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-3 text-sm font-medium transition-colors hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                          <span className="flex flex-wrap items-center gap-2">
                            {faq.question}
                            {faq.adminOnly && (
                              <Badge
                                variant="outline"
                                className="text-[10px]"
                              >
                                Admin
                              </Badge>
                            )}
                          </span>
                          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="px-6 pb-4 text-sm leading-relaxed text-muted-foreground">
                          {faq.answer}
                        </div>
                      </details>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
