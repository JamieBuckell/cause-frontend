<template>
  <div class="outstanding-report">
    <div class="report-heading">
      <div><h2>Outstanding hampers</h2><p>Donors with hampers still to be received in the selected campaign.</p></div>
      <button class="btn btn-info" :disabled="loading || !activeCampaign" @click="loadReport">{{ loading ? 'Loading…' : 'Refresh' }}</button>
    </div>
    <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
    <p v-if="loading" role="status">Loading outstanding hampers…</p>
    <template v-else-if="!error">
      <div class="report-summary">
        <div><span>Outstanding hampers</span><strong>{{ outstandingTotal }}</strong></div>
        <div><span>Donors to follow up</span><strong>{{ donorTotal }}</strong></div>
        <div><span>Outstanding, unconfirmed</span><strong>{{ unconfirmedTotal }}</strong></div>
      </div>
      <card>
        <div class="report-filters">
          <label>Search donors or hamper IDs<input v-model="search" class="form-control" type="search" placeholder="Name, company, email, phone or hamper ID"></label>
          <label>Order by<select v-model="sortBy" class="form-control"><option value="allocated">Total allocated · highest first</option><option value="outstanding">Outstanding · highest first</option></select></label>
        </div>
        <p class="small text-muted">Ties are ordered by donor name A–Z. Counts use current family assignments, including renamed hamper IDs. Received hampers and direct deliveries are excluded from outstanding counts.</p>
        <p v-if="updatedAt" class="small text-muted">Last refreshed {{ updatedAt }} · {{ visibleRows.length }} of {{ rows.length }} groups shown</p>
        <div class="table-responsive">
          <table class="table table-striped donor-table">
            <caption class="sr-only">Outstanding hampers by donor</caption>
            <thead><tr><th scope="col">Donor / company</th><th scope="col">Contact details</th><th scope="col">Total allocated</th><th scope="col">Outstanding</th><th scope="col">Confirmation of outstanding hampers</th><th scope="col">Allocation email last sent</th><th scope="col">Hamper details</th></tr></thead>
            <tbody v-for="(row, index) in visibleRows" :key="row.id || 'unallocated'">
              <tr>
                <td><router-link v-if="row.hasDonor" :to="'/donors/view/' + encodeURIComponent(row.id)">{{ row.name }}</router-link><strong v-else>{{ row.name }}</strong><small v-if="row.company">{{ row.company }}</small></td>
                <td><a v-if="row.email" :href="'mailto:' + row.email">{{ row.email }}</a><span v-else>—</span><small><a v-if="row.telephone" :href="'tel:' + row.telephone.replace(/[^+\d]/g, '')">{{ row.telephone }}</a></small></td>
                <td>{{ row.totalAllocated }}<small>{{ row.received }} received · {{ row.direct }} direct</small></td>
                <td><strong class="outstanding-count">{{ row.outstanding }}</strong></td>
                <td>{{ row.confirmed }} confirmed<small :class="{ 'text-danger': row.unconfirmed }">{{ row.unconfirmed }} {{ row.id ? 'unconfirmed' : 'awaiting allocation' }}</small></td>
                <td>{{ row.emailSentDate || 'Not recorded' }}</td>
                <td><button type="button" class="btn btn-sm btn-outline-info" :aria-expanded="expanded.includes(row.id) ? 'true' : 'false'" :aria-controls="'outstanding-details-' + index" @click="toggle(row.id)">{{ expanded.includes(row.id) ? 'Hide' : 'View' }} {{ row.outstanding }} hampers</button></td>
              </tr>
              <tr v-if="expanded.includes(row.id)" :id="'outstanding-details-' + index" class="detail-row"><td colspan="7">
                <table class="table hamper-table"><caption>Outstanding hampers · {{ row.name }}</caption><thead><tr><th scope="col">Current hamper ID</th><th scope="col">Confirmation</th><th scope="col">Allocated on</th><th scope="col">Confirmed on</th></tr></thead><tbody><tr v-for="hamper in row.hampers" :key="hamper.id || hamper.reference"><td>{{ hamper.reference }}</td><td>{{ hamper.confirmed ? 'Confirmed' : (row.id ? 'Unconfirmed' : 'Awaiting allocation') }}</td><td>{{ hamper.allocatedDate || 'Not recorded' }}</td><td>{{ hamper.confirmedDate || (hamper.confirmed ? 'Not recorded' : '—') }}</td></tr></tbody></table>
              </td></tr>
            </tbody>
            <tbody v-if="!visibleRows.length"><tr><td colspan="7">{{ rows.length ? 'No donors match your search.' : 'No outstanding hampers in this campaign.' }}</td></tr></tbody>
          </table>
        </div>
        <p class="small text-muted mb-0">Historical allocation and confirmation timestamps are not stored for most hampers. “Not recorded” means no date is available; the allocation email date is shown separately and is not a confirmation date. All recorded dates use the system’s local time.</p>
      </card>
    </template>
  </div>
</template>
<script>
import { listFamilies } from '@/api/families.api';
import { getByCampaign } from '@/api/campaign.api';
import { groupOutstandingDonors } from './outstandingHampers';

export default {
  data() { return { rows: [], search: '', sortBy: 'allocated', expanded: [], loading: false, error: '', updatedAt: '', requestId: 0, authorized: false }; },
  computed: {
    activeCampaign() { return this.$store.getters.getActiveCampaign; },
    outstandingTotal() { return this.rows.reduce((sum, row) => sum + row.outstanding, 0); },
    donorTotal() { return this.rows.filter(row => row.id).length; },
    unconfirmedTotal() { return this.rows.reduce((sum, row) => sum + row.unconfirmed, 0); },
    visibleRows() {
      const query = this.search.trim().toLowerCase();
      const rows = this.rows.filter(row => !query || [row.name, row.company, row.email, row.telephone, ...row.hampers.map(h => h.reference)].join(' ').toLowerCase().includes(query));
      const field = this.sortBy === 'outstanding' ? 'outstanding' : 'totalAllocated';
      return rows.sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
    },
  },
  watch: { activeCampaign() { this.loadReport(); } },
  methods: {
    toggle(id) { this.expanded = this.expanded.includes(id) ? this.expanded.filter(value => value !== id) : [...this.expanded, id]; },
    async loadReport() {
      if (!this.authorized) return;
      const requestId = ++this.requestId;
      const campaign = this.activeCampaign;
      this.rows = []; this.expanded = []; this.error = ''; this.updatedAt = ''; this.loading = true;
      try {
        if (!campaign) throw new Error('No campaign selected');
        const [families, campaignData] = await Promise.all([listFamilies(campaign), getByCampaign(campaign)]);
        if (requestId !== this.requestId || campaign !== this.activeCampaign) return;
        if (!Array.isArray(families?.data) || !Array.isArray(campaignData?.data?.donors)) throw new Error('Invalid report data');
        this.rows = groupOutstandingDonors(families.data, campaignData.data.donors);
        this.updatedAt = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' });
      } catch (_) {
        if (requestId === this.requestId) this.error = 'Unable to load outstanding hampers. Check the selected campaign and try Refresh.';
      } finally { if (requestId === this.requestId) this.loading = false; }
    },
  },
  async mounted() {
    this.authorized = Boolean(await this.userInGroup('admin'));
    if (!this.authorized) { this.$router.replace('/'); return; }
    await this.loadReport();
  },
  beforeDestroy() { this.requestId++; },
};
</script>
<style scoped>
.report-heading { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 20px; }
.report-heading h2 { font-size: 26px; margin: 0 0 8px; }
.report-heading p { color: #65736c; margin: 0; }
.report-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 24px; }
.report-summary > div { background: white; border: 1px solid #e1e7e3; border-radius: 10px; padding: 20px 24px; }
.report-summary span { display: block; font-size: 13px; color: #65736c; }
.report-summary strong { display: block; font-size: 30px; color: #087849; margin-top: 6px; }
.report-filters { display: flex; flex-wrap: wrap; gap: 20px; margin-bottom: 16px; }
.report-filters label { flex: 1; min-width: 230px; font-size: 13px; }
.report-filters input, .report-filters select { margin-top: 8px; }
.donor-table { font-size: 13px; }
.donor-table th { vertical-align: top; min-width: 110px; }
.donor-table td { vertical-align: top; overflow-wrap: anywhere; }
.donor-table small { display: block; margin-top: 6px; color: #65736c; }
.donor-table small.text-danger { color: #a63729; }
.outstanding-count { color: #087849; font-size: 20px; }
.donor-table .detail-row { background: #f0f6f2; }
.hamper-table { background: white; margin: 8px 0; }
.hamper-table caption { caption-side: top; color: #294a37; font-weight: 600; }
@media (max-width: 650px) { .report-summary { grid-template-columns: 1fr; gap: 10px; } .report-heading { align-items: flex-start; } }
</style>
