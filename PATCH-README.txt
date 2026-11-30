APS Branch Daily Target - Firestore Index Fix

This patch adds the composite index required by the branchDailyTargets snapshot query:
- branchId ASCENDING
- createdAt DESCENDING

Apply from the project root, then deploy only Firestore indexes:
  Expand-Archive -Path .\APS-Branch-Daily-Target-Index-Fix.zip -DestinationPath . -Force
  firebase deploy --only firestore:indexes --project erp-system-8179a

Note: If the index is already Building in Firebase Console, it must finish building before the query works. Deploying the config does not make an index immediately ready.
