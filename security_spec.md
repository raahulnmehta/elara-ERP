# Elara Living ERP Security Specification & Data Invariants

## 1. Data Invariants
1. **Store Isolation & Integrity**: Every core operational record (Lead, Customer, SiteVisit, Quotation, Booking, Payment, Project, Expense, TargetAOP) must reference a valid `storeId` string to maintain multi-experience-centre governance.
2. **Payment Immutability**: Client payments are write-once records (`Payment`). Once created, financial amounts cannot be silently edited. Any correction must be documented as an `isAdjustment: true` record with an audit justification.
3. **Audited Approvals**: Quotations with discount > 8% require explicit authorization flag and approver identity.
4. **Mandatory Audit Trail**: Every creation and modification must record `createdAt`, `updatedAt`, and `createdBy` (tied to verified user authentication).
5. **No Negative Currencies**: Monetary figures stored in paise must be positive or valid integer values.
6. **Role Validation**: Super Admin access matches verified email `furniturelanesindia@gmail.com` or administrator role record.

## 2. The "Dirty Dozen" Payloads (Rejected by Rules)
1. **Unauthenticated Write**: Creating a lead without `request.auth != null`.
2. **Missing storeId**: Submitting a project booking with an empty or non-string `storeId`.
3. **Ghost Fields / Schema Violation**: Adding an unpermitted field `isApprovedByOwner: true` into a payment record.
4. **Immutable Timestamp Tampering**: Modifying `createdAt` on an existing quotation or customer.
5. **Negative Payment Amount**: Attempting to insert `amountPaise: -500000` to spoof a refund without an adjustment record.
6. **ID Length Bomb / Resource Poisoning**: Attempting to create a document with a 2,000-character ID string (failing `isValidId`).
7. **Identity Spoofing**: Submitting `createdBy: "different-user-uid"` when `request.auth.uid` is different.
8. **Unauthorized Setting Overwrite**: Non-admin attempting to alter GST rates or discount limits in `/settings/`.
9. **Audit Log Tampering**: Attempting to delete or update an existing document in `/audit_logs/`.
10. **Quotation Total Mismatch**: Client submitting a quote with altered total without updating line items.
11. **Blanket Query Scraping**: Malicious client attempting to scrape payments without valid store or customer binding.
12. **Unverified Email Claim**: Calling admin routes with `email_verified == false`.

## 3. Security Rules Architecture
- `rules_version = '2';`
- Default deny catch-all `match /{document=**} { allow read, write: if false; }`
- Global primitive functions: `isSignedIn()`, `isValidId()`, `isAdmin()`, `incoming()`, `existing()`
- Entity validation helpers: `isValidStore()`, `isValidLead()`, `isValidCustomer()`, `isValidQuotation()`, `isValidBooking()`, `isValidPayment()`, `isValidProject()`, etc.
- Audit logs allow `create` and `read` for authenticated users; strictly disallow `update` and `delete`.
