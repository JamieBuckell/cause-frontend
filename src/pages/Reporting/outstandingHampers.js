export function groupOutstandingDonors(families = [], donors = []) {
  const donorById = new Map(donors.filter(d => d.status !== 'deleted').map(d => [d.GSI2PK, d]));
  const groups = new Map();
  for (const family of families) {
    if (family.status === 'deleted') continue;
    const id = family.allocatedTo && family.allocatedTo !== 'unallocated' ? family.allocatedTo : '';
    if (!groups.has(id)) {
      const donor = donorById.get(id);
      const details = donor?.donorDetails || {};
      groups.set(id, {
        id, hasDonor: Boolean(donor),
        name: [details.firstName, details.lastName].map(v => (v || '').trim()).filter(Boolean).join(' ') || details.company || (id ? 'Unknown donor' : 'Unallocated'),
        company: (details.company || '').trim(), email: donor?.GSI3PK || '', telephone: details.telephone || '',
        emailSentDate: donor?.familyDetails?.allocationEmailSentDate || '',
        totalAllocated: 0, received: 0, direct: 0, confirmed: 0, unconfirmed: 0, hampers: [],
      });
    }
    const row = groups.get(id);
    row.totalAllocated++;
    if (family.receiveStatus === 'hamper-received') row.received++;
    if (family.receiveStatus === 'direct-hamper') row.direct++;
    if (family.receiveStatus) continue;
    const confirmed = family.status === 'allocated-confirmed';
    row[confirmed ? 'confirmed' : 'unconfirmed']++;
    row.hampers.push({
      id: family.GSI2PK || family.SK,
      reference: (family.GSI2SK || '').replace(/^SK#/, '') || 'Unknown reference',
      confirmed,
      // Creation and allocation-email dates do not establish these dates.
      allocatedDate: family.allocatedDate || family.allocatedAt || '',
      confirmedDate: confirmed ? (family.confirmedDate || family.confirmedAt || '') : '',
    });
  }
  return [...groups.values()].filter(row => row.hampers.length).map(row => ({
    ...row, outstanding: row.hampers.length,
    hampers: row.hampers.sort((a, b) => a.reference.localeCompare(b.reference, 'en', { numeric: true })),
  })).sort((a, b) => b.totalAllocated - a.totalAllocated || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
}
