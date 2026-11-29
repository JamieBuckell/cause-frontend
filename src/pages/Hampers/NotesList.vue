<template>
  <div class="hamper-notes-list">
    <div class="notes-list-heading">
      <div><h2>Hampers with notes</h2><p>Search hamper IDs, nominators, donors or note text in the selected campaign.</p></div>
      <button type="button" class="btn btn-info" :disabled="loading || !campaignId" @click="load">Refresh</button>
    </div>
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
    <p v-if="!campaignId" class="alert alert-info">Select a campaign to view hamper notes.</p>
    <ListingsPage
      v-if="campaignId"
      :listingsData="rows"
      :options="options"
      :paginateOptions="{ perPage: 25, perPageOptions: [25, 50, 100] }"
      :dataLoading="loading"
      listingsType="hamper-notes"
    >
      <template slot="header">Hampers with notes ({{ rows.length }})<p class="small text-muted mb-0">Campaign: {{ campaignId }} · Only the newest note is shown in the scanner.</p></template>
      <template slot="filters"><p v-if="!loading && !rows.length && !error" class="col-12 text-muted mb-0">No hampers have notes in this campaign yet.</p></template>
    </ListingsPage>
  </div>
</template>
<script>
import ListingsPage from '@/components/Cards/ListingsPage.vue';
import NotesListCell from './NotesListCell.vue';
import { hamperNotes } from '@/api/families.api';
export default {
  components: { ListingsPage },
  data() {
    return {
      rows: [], loading: false, error: '', requestId: 0,
      options: {
        search: true, edit: false, delete: false, create: false, download: false,
        searchKeys: ['hamperId', 'nominatorName', 'donorName', 'noteText', 'allocationStatus'],
        columns: [
          { prop: 'hamperId', label: 'Hamper ID', minWidth: 140 },
          { prop: 'nominatorName', label: 'Nominator', minWidth: 160 },
          { prop: 'donorName', label: 'Donor', minWidth: 160 },
          { prop: 'allocationStatus', label: 'Allocation status', minWidth: 170 },
          { prop: 'bagsReceived', label: 'Bags received', minWidth: 110 },
          { prop: 'noteText', label: 'Notes', minWidth: 350, component: NotesListCell },
        ],
      },
    };
  },
  computed: { campaignId() { return this.$store.getters.getActiveCampaign; } },
  watch: { campaignId() { this.load(); } },
  mounted() { this.load(); },
  beforeDestroy() { this.requestId++; },
  methods: {
    name(person, fallback) { return person ? [person.firstName, person.lastName, person.company].filter(Boolean).join(' ') || fallback : fallback; },
    async load() {
      const requestId = ++this.requestId;
      const campaignId = this.campaignId;
      this.rows = []; this.error = ''; this.loading = false;
      if (!campaignId) return;
      this.loading = true;
      try {
        const { data } = await hamperNotes({ campaignId, action: 'list-all' });
        if (requestId !== this.requestId) return;
        if (!data.success) { this.error = Object.values(data.messages || {}).join(' ') || 'Unable to load hamper notes.'; return; }
        const statuses = { 'allocated-sent': 'Allocated - Unconfirmed', 'allocated-unconfirmed': 'Allocated - Unconfirmed', 'allocated-confirmed': 'Allocated - Confirmed', unallocated: 'Unallocated' };
        this.rows = data.hampers.map(hamper => ({ ...hamper,
          nominatorName: this.name(hamper.nominator, 'Not recorded'),
          donorName: this.name(hamper.donor, 'Not allocated'),
          allocationStatus: statuses[hamper.status] || hamper.status || 'Unallocated',
          noteText: hamper.notes.map(note => note.text).join('\n'),
        }));
      } catch (_) { if (requestId === this.requestId) this.error = 'Unable to load hamper notes. Please try again.'; }
      finally { if (requestId === this.requestId) this.loading = false; }
    },
  },
};
</script>
<style scoped>
.notes-list-heading { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 20px; }
.notes-list-heading h2 { margin: 0 0 8px; font-size: 26px; }
.notes-list-heading p { color: #65736c; margin: 0; }
@media (max-width: 767px) { .notes-list-heading { align-items: flex-start; flex-direction: column; } }
</style>
