# Libora Backend API Reference

Base URL (local): `http://localhost:8081`
Session Auth: Cookie-based Spring Security HTTP Session (`JSESSIONID`) with `credentials: "include"` / `"same-origin"`.

---

## 1. Authentication & Users (`/api/users`)

| Method | Endpoint | Access | Request / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/users/register` | Public | `{ "name", "email", "password" }` (min 6 chars). Always creates `STUDENT`. Returns `UserResponse` (`201`). |
| `POST` | `/api/users/login` | Public | `{ "email", "password" }`. Sets `JSESSIONID` session cookie. Returns `UserResponse` (`200`). |
| `POST` | `/api/users/logout` | Public | Invalidates session (`200`). |
| `GET` | `/api/users/me` | Authenticated | Returns current `UserResponse` (`200`) or `401`. |

**Default seeded Admin (dev):** `admin@libora.edu` / `Admin@123`

---

## 2. Books, Search & Approval Workflow (`/api/books`)

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/books` | Public | Lists all `APPROVED` resources. |
| `GET` | `/api/books/search?keyword=...&category=...` | Public | Case-insensitive title/author + category search on `APPROVED` resources. |
| `GET` | `/api/books/stats` | Public | Returns `{ "totalApproved": N, "categoryCounts": { ... } }`. |
| `GET` | `/api/books/{id}` | Public (if approved) | Returns `APPROVED` book, or `PENDING`/`REJECTED` only for uploader or `ADMIN`. |
| `GET` | `/api/books/my` | Authenticated | Lists all uploads (`PENDING`, `APPROVED`, `REJECTED`) by the logged-in user. |
| `POST` | `/api/books/upload` | `STUDENT`, `UPLOADER`, `ADMIN` | `multipart/form-data` (`file`: `.pdf`, max `25MB`). Returns `{ "url", "storage", "filename" }`. |
| `POST` | `/api/books` | `STUDENT`, `UPLOADER`, `ADMIN` | `{ "title", "author", "category", "resourceUrl", "description" }`. Sets `PENDING` for non-admin, `APPROVED` for `ADMIN`. |
| `PUT` | `/api/books/{id}` | Owner or `ADMIN` | Updates book fields (non-admin edits return to `PENDING`). |
| `DELETE` | `/api/books/{id}` | Owner or `ADMIN` | Deletes book and related borrow records (`204`). |
| `GET` | `/api/books/pending` | `ADMIN` | Lists books awaiting approval. |
| `GET` | `/api/books/all` | `ADMIN` | Lists all books across all statuses. |
| `PATCH` | `/api/books/{id}/approve` | `ADMIN` | Marks book `APPROVED`. |
| `PATCH` | `/api/books/{id}/reject` | `ADMIN` | Optional body `{ "reason": "..." }`. Marks book `REJECTED`. |

---

## 3. Borrowing & Return (`/api/borrows`)

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/borrows/{bookId}` | `STUDENT`, `UPLOADER`, `ADMIN` | Borrows an `APPROVED` book for 14 days (`201 BorrowResponse`). Blocks duplicate active borrows (`409`). |
| `PATCH` | `/api/borrows/{id}/return` | Borrower or `ADMIN` | Marks borrow `RETURNED` with timestamp (`200 BorrowResponse`). |
| `GET` | `/api/borrows/my` | Authenticated | Lists logged-in user's borrow history. |
| `GET` | `/api/borrows/all` | `ADMIN` | Lists all borrow records across users. |

---

## 4. Admin Role Management (`/api/admin`)

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/users` | `ADMIN` | Lists all users (`UserResponse`). |
| `PATCH` | `/api/admin/users/{id}/role` | `ADMIN` | Body `{ "role": "STUDENT" | "UPLOADER" | "ADMIN" }`. |

---

## 5. Optional Supabase Storage Setup

In `src/main/resources/application-local.properties`:
```properties
supabase.url=https://YOUR_PROJECT.supabase.co
supabase.key=YOUR_SERVICE_ROLE_OR_STORAGE_KEY
supabase.bucket=libora-books
```
When left blank, PDFs are stored locally under `uploads/` and served at `/uploads/{filename}`.
