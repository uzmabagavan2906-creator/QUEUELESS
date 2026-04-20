# Zero-Trust Security Specification for QueueLess

## 1. Data Invariants
-   A user PROFILE is immutable once role is set, except by admins.
-   Access to ORDERS is strictly restricted to the customer, the vendor, or admins.
-   STALL tags and status can ONLY be modified by admins.
-   REVIEWS can only be created if a verified, delivered order exists for that user and stall.

## 2. The Dirty Dozen (Attack Payloads)
1.  **Identity Spoofing:** Creating a stall with `vendorId` of another user.
2.  **Privilege Escalation:** A customer updating their profile to `role: 'admin'`.
3.  **Tag Poisoning:** A vendor adding 'Trending' tag to their own stall.
4.  **Status Shortcut:** A vendor promoting themselves from `NEW` to `PEOPLE'S LOVE`.
5.  **PII Leak:** A random signed-in user reading another user's profile detail directly. (Wait, `isSignedIn()` reads are allowed in current draft, need to check if PII is isolated).
6.  **Review Spam:** Creating a review for an order that hasn't been delivered.
7.  **Resource Poisoning:** Injecting a 2MB string into a stall name.
8.  **Sync Vulnerability:** Updating a stall's `rating` without a corresponding review document.
9.  **Terminal State Hack:** Moving an order from `cancelled` back to `ready`.
10. **ID Hijacking:** Creating a document with a malformed ID containing malicious scripts.
11. **Order Scraping:** Using a `list` query to fetch all orders without being an admin.
12. **Shadow Field Injection:** Adding an `isVerified: true` field to a stall document update.

## 3. Red Team Audit Report
| Collection | Identity Proof? | Schema Strict? | PII Isolated? |
| :--- | :--- | :--- | :--- |
| Users | Yes (`isOwner`) | Yes (`isValidUser`) | Partial (Read: `isSignedIn`) |
| Stalls | Yes (`isOwner`) | Yes (`isValidStall`) | Yes |
| Orders | Yes (Relational) | Yes (`isValidOrder`) | Yes |
| Reviews | Yes (`isOwner`) | Yes (`isValidReview`) | Yes |
