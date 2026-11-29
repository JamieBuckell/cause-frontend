<template>
  <div class="outstanding-checkin">
    <div class="screen-heading">
      <div><h2>Check outstanding hampers</h2><p>Work down the references. If a hamper is here, enter its total number of bags and receive it.</p></div>
      <button class="btn btn-info" :disabled="loading || Boolean(saving) || !activeCampaign" @click="loadHampers">{{ loading ? 'Loading…' : 'Refresh list' }}</button>
    </div>
    <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
    <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
    <p v-if="loading" role="status">Loading outstanding hampers…</p>
    <template v-else-if="!error">
      <p v-if="!canReceive" class="alert alert-warning">Check-in is only available for the current receiving campaign. Select {{ receivingCampaignName || receivingCampaign || 'the current campaign' }} and refresh the list.</p>
      <card>
        <div class="list-controls">
          <p><strong>{{ rows.length }}</strong> outstanding hampers <small v-if="updatedAt">· Refreshed {{ updatedAt }}</small></p>
          <label for="outstanding-search" class="sr-only">Search references or donors</label><input id="outstanding-search" v-model="search" class="form-control" type="search" placeholder="Find a reference or donor">
        </div>
        <div class="table-responsive"><table class="table table-striped checkin-table">
          <caption class="sr-only">Outstanding hampers in reference order</caption>
          <thead><tr><th scope="col">Hamper reference</th><th scope="col">Donor / company</th><th scope="col">Family size</th><th scope="col">Receive found hamper</th></tr></thead>
          <tbody>
            <tr v-for="row in visibleRows" :key="row.id">
              <th scope="row" class="hamper-reference">{{ row.reference }}</th>
              <td>{{ row.donor }}<small v-if="row.company">{{ row.company }}</small></td>
              <td>{{ row.units }}</td>
              <td><form class="receive-form" @submit.prevent="receive(row)">
                <label :for="'bags-' + row.id">Bags found</label>
                <input :id="'bags-' + row.id" v-model="row.bags" class="form-control bags-input" type="number" min="1" step="1" inputmode="numeric" required :disabled="!canReceive || Boolean(saving)" :aria-describedby="row.error ? 'error-' + row.id : null">
                <button class="btn btn-success" type="submit" :disabled="!canReceive || Boolean(saving)">{{ saving === row.id ? 'Receiving…' : 'Receive' }}</button>
              </form><p v-if="row.error" :id="'error-' + row.id" class="text-danger row-error" role="alert">{{ row.error }}</p></td>
            </tr>
            <tr v-if="!visibleRows.length"><td colspan="4">{{ rows.length ? 'No outstanding hampers match your search.' : 'All hampers in this campaign have been received or marked for direct delivery.' }}</td></tr>
          </tbody>
        </table></div>
        <p class="small text-muted mb-0">References are in order, including any letter suffixes. Received hampers and direct deliveries are excluded. Successful check-ins disappear from this list.</p>
      </card>
    </template>
  </div>
</template>
<script>
import { listFamilies, getScannerCampaign, checkHamper, recieveHamper } from '@/api/families.api';
import { getByCampaign } from '@/api/campaign.api';

export default {
  data() { return { rows: [], search: '', loading: false, saving: '', error: '', notice: '', updatedAt: '', receivingCampaign: '', receivingCampaignName: '', requestId: 0, authorized: false }; },
  computed: {
    activeCampaign() { return this.$store.getters.getActiveCampaign; },
    canReceive() { return Boolean(this.authorized && this.activeCampaign && this.activeCampaign === this.receivingCampaign && !this.loading); },
    visibleRows() {
      const query = this.search.trim().toLowerCase();
      return this.rows.filter(row => !query || [row.reference, row.donor, row.company].join(' ').toLowerCase().includes(query));
    },
  },
  watch: { activeCampaign() { this.loadHampers(); } },
  methods: {
    responseMessage(data, fallback) {
      const messages = Object.values(data?.messages || {}).filter(value => typeof value === 'string');
      return messages.join(' ') || fallback;
    },
    async loadHampers() {
      if (!this.authorized) return;
      const requestId = ++this.requestId;
      const campaign = this.activeCampaign;
      this.loading = true; this.rows = []; this.error = ''; this.notice = ''; this.updatedAt = ''; this.receivingCampaign = ''; this.receivingCampaignName = '';
      try {
        if (!campaign) throw new Error('Select a campaign first.');
        const [families, campaignData, current] = await Promise.all([listFamilies(campaign), getByCampaign(campaign), getScannerCampaign()]);
        if (requestId !== this.requestId || campaign !== this.activeCampaign) return;
        if (!Array.isArray(families?.data) || !Array.isArray(campaignData?.data?.donors) || !current?.data?.campaignId) throw new Error('Unable to load outstanding hampers and the current receiving campaign. Try Refresh list.');
        this.receivingCampaign = current.data.campaignId;
        this.receivingCampaignName = current.data.campaignName || current.data.campaignId;
        const donors = new Map(campaignData.data.donors.filter(d => d.status !== 'deleted').map(d => [d.GSI2PK, d]));
        this.rows = families.data.filter(f => f.status !== 'deleted' && !f.receiveStatus).map(f => {
          const donor = donors.get(f.allocatedTo);
          const details = donor?.donorDetails || {};
          return { id: f.GSI2PK || f.SK, reference: (f.GSI2SK || '').replace(/^SK#/, ''),
            donor: [details.firstName, details.lastName].filter(Boolean).join(' ') || (f.allocatedTo && f.allocatedTo !== 'unallocated' ? 'Unknown donor' : 'Unallocated'),
            company: details.company || '', units: f.totalUnit ?? '—', bags: '', error: '' };
        }).sort((a, b) => a.reference.localeCompare(b.reference, 'en', { numeric: true, sensitivity: 'base' }));
        this.updatedAt = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London' });
      } catch (error) {
        if (requestId === this.requestId) this.error = error.message || 'Unable to load outstanding hampers. Try Refresh list.';
      } finally { if (requestId === this.requestId) this.loading = false; }
    },
    async receive(row) {
      if (!this.canReceive || this.saving || !this.rows.includes(row)) return;
      row.error = '';
      const noBags = Number(row.bags);
      if (!row.reference || !Number.isSafeInteger(noBags) || noBags <= 0) {
        row.error = 'Enter a positive whole number of bags.'; return;
      }
      const campaign = this.activeCampaign;
      const requestId = this.requestId;
      this.saving = row.id; this.notice = '';
      const stillCurrent = () => campaign === this.activeCampaign && requestId === this.requestId;
      try {
        // Re-check stale lists before writing so an existing bag count is not replaced.
        const checked = await checkHamper({ hamperId: row.reference, expectedCampaignId: campaign });
        if (!stillCurrent()) return;
        if (checked?.data?.campaignId !== campaign) throw new Error(this.responseMessage(checked?.data, 'The receiving campaign has changed. Refresh the list.'));
        if (Number(checked.data.bagsReceived) > 0) {
          this.rows = this.rows.filter(f => f !== row);
          this.notice = `${row.reference} was already received (${checked.data.bagsReceived} bags). Its bag count has been kept.`;
          return;
        }
        if (!checked.data.success) throw new Error(this.responseMessage(checked.data, 'Unable to check this hamper. Refresh the list and try again.'));
        const result = await recieveHamper({ hamperId: row.reference, noBags, expectedCampaignId: campaign });
        if (!stillCurrent()) return;
        if (!result?.data?.success || result.data.campaignId !== campaign) throw new Error(this.responseMessage(result?.data, 'Receipt could not be confirmed. Refresh the list before trying again.'));
        this.rows = this.rows.filter(f => f !== row);
        this.notice = `${row.reference} received — ${noBags} ${noBags === 1 ? 'bag' : 'bags'}.`;
      } catch (error) {
        if (stillCurrent()) row.error = error.response ? this.responseMessage(error.response.data, 'Unable to confirm receipt. Refresh the list before trying again.') : (error.message || 'Unable to confirm receipt. Refresh the list before trying again.');
      } finally { this.saving = ''; }
    },
  },
  async mounted() {
    this.authorized = Boolean(await this.userInGroup('admin'));
    if (!this.authorized) { this.$router.replace('/'); return; }
    await this.loadHampers();
  },
  beforeDestroy() { this.requestId++; },
};
</script>
<style scoped>
.screen-heading { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 24px; }
.screen-heading h2 { font-size: 26px; margin: 0 0 8px; }
.screen-heading p { color: #65736c; margin: 0; }
.list-controls { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; }
.list-controls p { margin: 0; }.list-controls input { max-width: 360px; }.list-controls strong { font-size: 26px; color: #087849; }
.checkin-table td, .checkin-table th { vertical-align: middle; }.hamper-reference { font-size: 18px; white-space: nowrap; }
.checkin-table small { display: block; color: #65736c; }.receive-form { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.receive-form label { margin: 0; font-size: 13px; white-space: nowrap; }.bags-input { width: 85px; }.receive-form .btn { margin: 0; }
.row-error { margin: 8px 0 0; font-size: 13px; }
@media (max-width: 650px) { .screen-heading, .list-controls { align-items: flex-start; flex-direction: column; }.list-controls input { max-width: 100%; }.receive-form { min-width: 230px; } }
</style>
