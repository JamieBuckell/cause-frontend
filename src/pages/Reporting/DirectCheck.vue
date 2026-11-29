<template>
  <card>
    <h3 slot="header" class="card-title">Direct Hamper Check</h3>
    <p>Donors with at least one hamper marked as direct in the selected campaign.</p>
    <button type="button" class="btn btn-info" :disabled="loading" @click="loadReport">Refresh</button>
    <p v-if="loading" role="status">Loading direct hamper report…</p>
    <p v-else-if="error" role="alert" class="text-danger">{{ error }}</p>
    <template v-else>
      <p>{{ rows.length }} donors · {{ directTotal }} direct hampers</p>
      <div class="table-responsive">
        <table class="table table-striped">
          <thead>
            <tr><th scope="col">Donor</th><th scope="col">Company</th><th scope="col">Email</th><th scope="col">Direct hampers</th><th scope="col">Hamper IDs not marked direct</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td><router-link :to="'/donors/view/' + encodeURIComponent(row.id)">{{ row.name }}</router-link></td>
              <td>{{ row.company || '—' }}</td>
              <td>{{ row.email || '—' }}</td>
              <td>{{ row.directCount }}</td>
              <td>{{ row.otherHampers || 'None' }}</td>
            </tr>
            <tr v-if="!rows.length"><td colspan="5">No donors have hampers marked as direct in this campaign.</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </card>
</template>
<script>
import { listFamilies } from '@/api/families.api';
import { getByCampaign } from '@/api/campaign.api';
import { groupDirectDonors } from './directCheck';

export default {
  data() {
    return { rows: [], loading: false, error: '', requestId: 0 };
  },
  computed: {
    activeCampaign() { return this.$store.getters.getActiveCampaign; },
    directTotal() { return this.rows.reduce((sum, row) => sum + row.directCount, 0); },
  },
  watch: {
    activeCampaign() { this.loadReport(); },
  },
  methods: {
    async loadReport() {
      if (!this.userInGroup('admin')) return;
      const requestId = ++this.requestId;
      const campaign = this.activeCampaign;
      this.rows = [];
      this.error = '';
      this.loading = true;
      try {
        if (!campaign) throw new Error('No campaign selected');
        const [families, campaignData] = await Promise.all([listFamilies(campaign), getByCampaign(campaign)]);
        if (requestId !== this.requestId) return;
        if (!Array.isArray(families.data) || !Array.isArray(campaignData.data?.donors)) throw new Error('Invalid report data');
        this.rows = groupDirectDonors(families.data, campaignData.data.donors);
      } catch (_) {
        if (requestId === this.requestId) this.error = 'Unable to load the report. Check the selected campaign and try Refresh.';
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
    },
  },
  mounted() {
    if (!this.userInGroup('admin')) { this.$router.replace('/'); return; }
    this.loadReport();
  },
  beforeDestroy() { this.requestId += 1; },
};
</script>
