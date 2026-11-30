/**
 * Resolve a user creation timestamp from Firestore Timestamp, Date,
 * epoch milliseconds/seconds, or an ISO date string.
 * Returns null when the record does not have a usable creation date.
 */
export const getUserCreationTime = (value) => {
  if (value == null) return null;

  if (typeof value.toMillis === "function") {
    const millis = value.toMillis();
    return Number.isFinite(millis) ? millis : null;
  }

  if (typeof value.toDate === "function") {
    const date = value.toDate();
    const millis = date instanceof Date ? date.getTime() : NaN;
    return Number.isFinite(millis) ? millis : null;
  }

  if (value instanceof Date) {
    const millis = value.getTime();
    return Number.isFinite(millis) ? millis : null;
  }

  if (typeof value === "number") {
    const millis = value > 0 && value < 1_000_000_000_000
      ? value * 1000
      : value;
    return Number.isFinite(millis) ? millis : null;
  }

  if (typeof value === "string") {
    const millis = Date.parse(value);
    return Number.isFinite(millis) ? millis : null;
  }

  if (typeof value === "object") {
    const seconds = Number.isFinite(value.seconds)
      ? value.seconds
      : Number.isFinite(value._seconds)
        ? value._seconds
        : null;

    if (seconds !== null) {
      const nanoseconds = Number.isFinite(value.nanoseconds)
        ? value.nanoseconds
        : Number.isFinite(value._nanoseconds)
          ? value._nanoseconds
          : 0;
      return seconds * 1000 + nanoseconds / 1_000_000;
    }
  }

  return null;
};

/**
 * Stable ascending sort: oldest registered users first.
 * Records without createdAt are kept at the end because their true
 * creation order cannot be determined reliably.
 */
export const sortUsersByCreationDate = (users = []) =>
  users
    .map((user, originalIndex) => ({
      user,
      originalIndex,
      createdAt: getUserCreationTime(user?.createdAt),
    }))
    .sort((a, b) => {
      if (a.createdAt === null && b.createdAt !== null) return 1;
      if (a.createdAt !== null && b.createdAt === null) return -1;
      if (a.createdAt === null && b.createdAt === null) {
        return a.originalIndex - b.originalIndex;
      }
      return a.createdAt - b.createdAt || a.originalIndex - b.originalIndex;
    })
    .map(({ user }) => user);
