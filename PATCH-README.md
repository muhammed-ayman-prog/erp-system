# APS Users Oldest-to-Newest Sort Patch

## Change
- User Management now sorts accounts by their Firestore `createdAt` value in ascending order (oldest first, newest last).
- Supports Firestore Timestamp, Date, epoch seconds/milliseconds, and ISO date strings.
- Uses a stable sort so accounts created at the same time retain their existing relative order.
- Legacy records without a readable `createdAt` are kept at the end because their actual creation order cannot be inferred reliably.
- Sorting is done in the client after fetching the collection. No Firestore index, Cloud Function, security rule, or database migration is required.

## Files
- `src/features/users/services/users.service.js`
- `src/features/users/utils/userCreationSort.js`

## Apply
Extract the ZIP into the project root, then run:

```powershell
npm run lint
npm run build
```
