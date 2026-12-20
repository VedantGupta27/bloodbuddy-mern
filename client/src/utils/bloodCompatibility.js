/**
 * ABO + Rh Red Blood Cell Compatibility Matrix.
 * Maps a recipient's required blood group to all medically compatible donor blood groups.
 */
export const RECIPIENT_COMPATIBILITY_MAP = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

/**
 * Returns all medically compatible donor blood groups for a recipient blood group,
 * with the exact blood group listed first.
 */
export function getCompatibleDonorGroups(recipientGroup) {
  const compatible = RECIPIENT_COMPATIBILITY_MAP[recipientGroup] || [recipientGroup];
  return [recipientGroup, ...compatible.filter((g) => g !== recipientGroup)];
}

/**
 * Checks whether a donor blood group can medically donate RBCs to a recipient group.
 */
export function canDonateTo(donorGroup, recipientGroup) {
  const allowed = RECIPIENT_COMPATIBILITY_MAP[recipientGroup] || [];
  return allowed.includes(donorGroup);
}
