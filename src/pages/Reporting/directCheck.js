export function groupDirectDonors(families = [], donors = []) {
  const donorById = new Map(donors.map(donor => [donor.GSI2PK, donor]));
  const groups = new Map();
  for (const family of families) {
    if (!family.allocatedTo || family.status === 'deleted') continue;
    const id = family.allocatedTo;
    if (!groups.has(id)) {
      const donor = donorById.get(id);
      const details = donor?.donorDetails || {};
      groups.set(id, {
        id,
        name: [details.firstName, details.lastName].filter(Boolean).join(' ') || details.company || 'Unknown donor',
        company: details.company || '',
        email: donor?.GSI3PK || '',
        directCount: 0,
        otherHampers: [],
      });
    }
    const row = groups.get(id);
    if (family.receiveStatus === 'direct-hamper') row.directCount += 1;
    else row.otherHampers.push((family.GSI2SK || '').replace(/^SK#/, '') || family.GSI2PK || 'Unknown hamper ID');
  }
  return [...groups.values()]
    .filter(row => row.directCount > 0)
    .map(row => ({ ...row, otherHampers: row.otherHampers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(', ') }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
