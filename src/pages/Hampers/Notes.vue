<template>
  <div class="hamper-notes">
    <header class="notes-heading">
      <div><span class="eyebrow">Hampers</span><h2>Hamper notes</h2><p>Find a hamper and leave a message for the receiving team.</p></div>
      <span class="campaign-label"><i class="nc-icon nc-spaceship" aria-hidden="true"></i> {{ campaignId || 'No campaign selected' }}</span>
    </header>
    <section class="search-panel" aria-labelledby="search-heading">
      <div class="search-intro"><span class="section-icon"><i class="nc-icon nc-zoom-split" aria-hidden="true"></i></span><div><h3 id="search-heading">Find a hamper</h3><p>Search within your selected campaign.</p></div></div>
      <form class="hamper-search" @submit.prevent="search">
        <label class="sr-only" for="note-hamper-id">Hamper ID</label>
        <input id="note-hamper-id" v-model="hamperId" class="form-control" placeholder="Hamper ID, e.g. HC04HL-012" :disabled="busy || !campaignId" autocomplete="off" autocapitalize="characters" spellcheck="false" required />
        <button class="btn notes-primary" :disabled="busy || !campaignId || !hamperId.trim()"><span v-if="busy && !hamper" class="spinner-border spinner-border-sm mr-2" aria-hidden="true"></span>{{ busy && !hamper ? 'Searching…' : 'Find hamper' }}</button>
      </form>
    </section>
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
    <div v-if="saved" class="save-confirmation" role="status">✓ {{ saved }}</div>
    <div v-if="!hamper" class="notes-empty" role="status">
      <span class="empty-icon"><i class="nc-icon nc-bag" aria-hidden="true"></i></span>
      <h3>{{ busy ? 'Finding your hamper…' : campaignId ? 'Start with a hamper ID' : 'Select a campaign to get started' }}</h3>
      <p>{{ campaignId ? 'Its details and any existing notes will appear here.' : 'Use the campaign selector above, then search for a hamper.' }}</p>
    </div>
    <div v-else class="notes-grid">
      <section class="notes-panel hamper-details" aria-labelledby="hamper-heading">
        <div class="panel-heading"><div><span class="eyebrow">Hamper details</span><h3 id="hamper-heading" class="hamper-reference">{{ hamper.hamperId }}</h3></div><span class="status-pill" :class="{ 'status-positive': hamper.status === 'allocated-confirmed' }">{{ allocationStatus }}</span></div>
        <div class="hamper-stats"><div><strong>{{ hamper.bagsReceived }}</strong><span>Bags received</span></div><div><strong>{{ hamper.totalUnit }}</strong><span>Family units</span></div><div><strong>{{ hamper.members.length }}</strong><span>Family members</span></div></div>
        <dl class="receipt-details"><div><dt>Receipt status</dt><dd>{{ receiptStatus }}</dd></div><div><dt>Received</dt><dd>{{ hamper.receivedDate || 'Not yet received' }}</dd></div></dl>
        <div class="contact-section" v-for="contact in contacts" :key="contact.label">
          <span class="contact-icon"><i :class="contact.icon" aria-hidden="true"></i></span>
          <div><h4>{{ contact.label }}</h4><template v-if="contact.value"><strong>{{ contactName(contact.value) }}</strong><span v-if="contact.value.company">{{ contact.value.company }}</span><span v-if="contact.value.email">{{ contact.value.email }}</span><span v-if="contact.value.telephone">{{ contact.value.telephone }}</span></template><p v-else>{{ contact.empty }}</p></div>
        </div>
        <div class="family-section"><h4>Family members</h4><p v-if="!hamper.members.length" class="muted-copy">No family members recorded.</p><ul v-else class="member-list"><li v-for="(member, index) in hamper.members" :key="index"><span class="member-number">{{ index + 1 }}</span><div><strong>{{ member.whoOther || member.who || 'Family member' }}</strong><span v-if="member.age !== '' && member.age != null">Age {{ member.age }} {{ member.ageType || '' }}</span><p v-if="member.additionalInfo">{{ member.additionalInfo }}</p></div></li></ul></div>
      </section>
      <div class="notes-column">
        <section class="notes-panel composer" aria-labelledby="add-note-heading">
          <div class="panel-heading"><div><span class="eyebrow">Message for the team</span><h3 id="add-note-heading">Add a note</h3></div><i class="nc-icon nc-notes composer-icon" aria-hidden="true"></i></div>
          <div class="scanner-hint"><i class="nc-icon nc-mobile" aria-hidden="true"></i><span>Only the newest note is shown when <strong>{{ hamper.hamperId }}</strong> is checked in the scanner. Adding a note replaces the current message.</span></div>
          <form @submit.prevent="save">
            <label for="hamper-note">Note</label>
            <textarea id="hamper-note" v-model="note" class="form-control note-input" rows="5" maxlength="2000" :disabled="busy" placeholder="Anything the receiving team needs to know about this hamper…" aria-describedby="note-limit" required></textarea>
            <div class="composer-footer"><span id="note-limit" class="character-count">{{ note.length.toLocaleString('en-GB') }} / 2,000 characters</span><button class="btn notes-primary" :disabled="busy || !note.trim()"><span v-if="savingNote" class="spinner-border spinner-border-sm mr-2" aria-hidden="true"></span>{{ savingNote ? 'Saving…' : 'Save note' }}</button></div>
          </form>
        </section>
        <section class="notes-panel history-panel" aria-labelledby="history-heading">
          <div class="history-heading"><h3 id="history-heading">Note history <span class="note-count">{{ hamper.notes.length }}</span></h3><span v-if="hamper.notes.length" class="muted-copy">Newest first</span></div>
          <div v-if="!hamper.notes.length" class="history-empty"><i class="nc-icon nc-chat-round" aria-hidden="true"></i><h4>No notes yet</h4><p>Add the first note using the form above.</p></div>
          <p v-if="hamper.notes.length && !hamper.currentNoteId" class="muted-copy mt-3">The current note was removed. No note will appear in the scanner until a new one is added.</p>
          <ol v-if="hamper.notes.length" class="note-history">
            <li v-for="(item, index) in sortedNotes" :key="item.id">
              <div class="note-meta"><span class="note-author">{{ item.author || 'Administrator' }}</span><time :datetime="item.createdAt">{{ date(item.createdAt) }}</time></div>
              <span v-if="item.id === hamper.currentNoteId" class="current-note-label">Shown in scanner</span>
              <form v-if="editingId === item.id" @submit.prevent="request('edit', item.id)">
                <label :for="'edit-note-' + index">Edit note</label>
                <textarea :id="'edit-note-' + index" v-model="editText" class="form-control note-input" rows="4" maxlength="2000" :disabled="busy" required></textarea>
                <div class="note-actions"><button type="submit" class="btn notes-primary" :disabled="busy || !editText.trim()">{{ busy ? 'Saving…' : 'Save changes' }}</button><button type="button" class="note-action" :disabled="busy" @click="editingId = ''">Cancel</button></div>
              </form>
              <template v-else>
                <p>{{ item.text }}</p>
                <small v-if="item.updatedAt" class="muted-copy">Edited {{ date(item.updatedAt) }}<span v-if="item.updatedBy"> by {{ item.updatedBy }}</span></small>
                <div v-if="removingId === item.id" class="remove-confirmation" role="alert">
                  <p>Remove this note? <span v-if="item.id === hamper.currentNoteId">This will also clear the scanner message.</span></p>
                  <div class="note-actions"><button type="button" class="note-action remove-action" :disabled="busy" @click="request('remove', item.id)">{{ busy ? 'Removing…' : 'Remove note' }}</button><button type="button" class="note-action" :disabled="busy" @click="removingId = ''">Cancel</button></div>
                </div>
                <div v-else class="note-actions"><button type="button" class="note-action" :disabled="busy" @click="startEdit(item)">Edit</button><button type="button" class="note-action remove-action" :disabled="busy" @click="confirmRemove(item.id)">Remove</button></div>
              </template>
            </li>
          </ol>
        </section>
      </div>
    </div>
  </div>
</template>
<script>
import { hamperNotes } from '@/api/families.api';
export default {
  data: () => ({ hamperId: '', hamper: null, note: '', busy: false, error: '', saved: '', savingNote: false, editingId: '', editText: '', removingId: '' }),
  computed: {
    campaignId() { return this.$store.getters.getActiveCampaign; },
    contacts() {
      return [
        { label: 'Nominator', icon: 'nc-icon nc-single-02', value: this.hamper.nominator, empty: 'No nominator recorded' },
        { label: 'Donor', icon: 'nc-icon nc-delivery-fast', value: this.hamper.donor, empty: 'No donor allocated' },
      ];
    },
    sortedNotes() { return [...this.hamper.notes].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')); },
    receiptStatus() {
      const statuses = { 'hamper-received': 'Received', 'direct-hamper': 'Delivered directly' };
      return statuses[this.hamper.receiveStatus] || (this.hamper.receiveStatus || 'Not received').replace(/-/g, ' ');
    },
    allocationStatus() {
      const statuses = { 'allocated-sent': 'Allocated - Unconfirmed', 'allocated-unconfirmed': 'Allocated - Unconfirmed', 'allocated-confirmed': 'Allocated - Confirmed', unallocated: 'Unallocated' };
      return statuses[this.hamper.status] || this.hamper.status || 'Unallocated';
    },
  },
  mounted() { this.openFromRoute(); },
  watch: {
    '$route.query.hamperId'() { this.openFromRoute(); },
    campaignId() { this.hamper = null; this.note = ''; this.error = ''; this.saved = ''; this.editingId = ''; this.removingId = ''; },
    hamperId() { this.hamper = null; this.note = ''; this.saved = ''; this.editingId = ''; this.removingId = ''; },
  },
  methods: {
    async openFromRoute() {
      const id = this.$route.query.hamperId;
      if (typeof id !== 'string' || !id.trim()) return;
      this.hamperId = id;
      await this.$nextTick();
      await this.search();
    },
    contactName(value) { return [value.firstName, value.lastName].filter(Boolean).join(' ') || 'Name not recorded'; },
    date(value) {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? 'Date not recorded' : date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    },
    startEdit(item) { this.editingId = item.id; this.editText = item.text; this.removingId = ''; this.saved = ''; },
    confirmRemove(id) { this.removingId = id; this.editingId = ''; this.saved = ''; },
    async search() { await this.request('list'); },
    async save() { await this.request('add'); },
    async request(action, noteId) {
      if (this.busy || !this.campaignId || (action !== 'list' && !this.hamper)) return;
      const text = action === 'edit' ? this.editText : this.note;
      if (['add', 'edit'].includes(action) && !text.trim()) return;
      const campaignId = this.campaignId;
      const hamperId = action === 'list' ? this.hamperId : this.hamper.hamperId;
      this.busy = true; this.savingNote = action === 'add'; this.error = ''; this.saved = '';
      if (action === 'list') { this.hamper = null; this.editingId = ''; this.removingId = ''; }
      try {
        const { data } = await hamperNotes({ campaignId, hamperId, action,
          ...(['add', 'edit'].includes(action) ? { note: text } : {}),
          ...(['edit', 'remove'].includes(action) ? { noteId } : {}),
        });
        if (campaignId !== this.campaignId) return;
        if (!data.success) { this.error = Object.values(data.messages || {}).join(' ') || 'Unable to complete request.'; return; }
        this.hamper = data.hamper;
        if (action === 'add') { this.note = ''; this.saved = 'Note saved. It is now the only note shown in the scanner.'; }
        if (action === 'edit') { this.editingId = ''; this.editText = ''; this.saved = 'Note updated.'; }
        if (action === 'remove') { this.removingId = ''; this.saved = 'Note removed.'; }
      } catch (_) { this.error = 'Unable to load or save hamper notes. Please try again.'; }
      finally { this.busy = false; this.savingNote = false; }
    },
  },
};
</script>

<style scoped>
.hamper-notes { --notes-green: #087849; --notes-ink: #27372f; --notes-muted: #65736c; color: var(--notes-ink); max-width: 1380px; margin: 0 auto; padding: 8px 0 30px; }
.notes-heading { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 24px; }
.eyebrow { display: block; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--notes-green); margin-bottom: 7px; }
.notes-heading h2 { font-size: 30px; font-weight: 600; margin: 0 0 8px; letter-spacing: -.6px; }
.notes-heading p, .search-intro p { color: var(--notes-muted); margin: 0; }
.campaign-label { display: inline-flex; align-items: center; gap: 9px; border: 1px solid #dce5df; background: #fff; border-radius: 20px; padding: 9px 14px; font-size: 12px; flex-shrink: 0; }
.search-panel, .notes-panel { background: #fff; border: 1px solid #e1e7e3; border-radius: 12px; box-shadow: 0 3px 12px rgba(30,61,42,.035); }
.search-panel { display: flex; align-items: center; gap: 30px; padding: 23px 26px; margin-bottom: 24px; }
.search-intro { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
.search-intro h3 { font-size: 16px; font-weight: 600; margin: 0 0 5px; }
.search-intro p { font-size: 12px; }
.section-icon, .contact-icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 10px; background: #edf6f0; color: var(--notes-green); font-size: 20px; flex-shrink: 0; }
.hamper-search { display: flex; gap: 10px; flex: 1; }
.hamper-search .form-control { min-width: 0; height: 44px; border-radius: 7px; border-color: #d5dfd9; }
.notes-primary { margin: 0; background: var(--notes-green); border: 1px solid var(--notes-green); color: #fff; border-radius: 7px; padding: 11px 20px; font-weight: 600; font-size: 13px; white-space: nowrap; }
.notes-primary:hover:not(:disabled) { background: #065d38; border-color: #065d38; }
.notes-primary:disabled { opacity: .5; cursor: default; }
.hamper-notes input:focus, .hamper-notes textarea:focus { border-color: var(--notes-green); box-shadow: 0 0 0 3px rgba(8,120,73,.1); }
.notes-primary:focus-visible { outline: 3px solid #9fcab2; outline-offset: 3px; }
.notes-grid { display: grid; grid-template-columns: minmax(0,.9fr) minmax(0,1.3fr); gap: 24px; align-items: start; }
.notes-column { display: grid; gap: 24px; min-width: 0; }
.notes-panel { padding: 26px; min-width: 0; }
.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 23px; }
.panel-heading h3, .history-heading h3 { font-size: 20px; font-weight: 600; margin: 0; }
.panel-heading .hamper-reference { font-size: 24px; letter-spacing: .2px; overflow-wrap: anywhere; }
.status-pill { background: #fff4dd; color: #86601d; padding: 6px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; text-align: center; }
.status-positive { background: #e8f4ec; color: #17683d; }
.hamper-stats { display: grid; grid-template-columns: repeat(3,1fr); background: #f5f8f6; border-radius: 9px; padding: 18px 0; margin-bottom: 22px; }
.hamper-stats > div { text-align: center; padding: 0 5px; border-right: 1px solid #dfe7e2; }
.hamper-stats > div:last-child { border: 0; }
.hamper-stats strong { display: block; font-size: 26px; font-weight: 600; line-height: 1.2; }
.hamper-stats span { display: block; font-size: 11px; color: var(--notes-muted); margin-top: 6px; }
.receipt-details { font-size: 13px; margin: 0 0 22px; }
.receipt-details > div { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; }
.receipt-details dt { font-weight: 400; color: var(--notes-muted); }
.receipt-details dd { text-align: right; margin: 0; overflow-wrap: anywhere; }
.contact-section { display: flex; gap: 13px; border-top: 1px solid #e8ede9; padding: 20px 0; }
.contact-section > div { min-width: 0; overflow-wrap: anywhere; }
.contact-icon { width: 34px; height: 34px; font-size: 16px; background: #f3f5f4; color: #76837c; }
.contact-section h4, .family-section h4 { font-size: 12px; font-weight: 600; color: var(--notes-muted); margin: 0 0 8px; }
.contact-section strong { display: block; font-size: 14px; font-weight: 600; margin-bottom: 4px; }
.contact-section span:not(.contact-icon), .contact-section p { display: block; font-size: 13px; color: var(--notes-muted); margin: 0; line-height: 1.7; }
.family-section { border-top: 1px solid #e8ede9; padding-top: 20px; }
.member-list { list-style: none; margin: 0; padding: 0; }
.member-list li { display: flex; gap: 10px; margin-top: 14px; font-size: 13px; }
.member-number { background: #f3f5f4; color: var(--notes-muted); border-radius: 50%; width: 24px; height: 24px; display: grid; place-items: center; font-size: 11px; flex-shrink: 0; }
.member-list strong { font-weight: 600; }
.member-list div > span { display: block; color: var(--notes-muted); margin-top: 2px; }
.member-list p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 5px 0 0; color: var(--notes-muted); }
.composer-icon { font-size: 25px; color: #9bb6a6; }
.scanner-hint { display: flex; align-items: center; gap: 12px; padding: 13px 15px; border-radius: 8px; background: #f0f7f2; color: #456452; font-size: 12px; line-height: 1.6; margin-bottom: 20px; }
.scanner-hint > i { font-size: 22px; }
.composer label { font-size: 13px; font-weight: 600; }
.note-input { min-height: 145px; resize: vertical; border-radius: 8px; padding: 14px; border-color: #d5dfd9; line-height: 1.7; font-size: 14px; }
.composer-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; }
.character-count, .muted-copy { font-size: 12px; color: var(--notes-muted); }
.save-confirmation { background: #e8f4ec; color: #17683d; border-radius: 7px; padding: 12px 14px; font-size: 13px; margin-bottom: 16px; }
.history-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.history-heading h3 { font-size: 17px; }
.note-count { display: inline-block; background: #f0f3f1; color: var(--notes-muted); font-size: 12px; border-radius: 20px; padding: 3px 8px; margin-left: 5px; vertical-align: middle; }
.note-history { list-style: none; padding: 0; margin: 8px 0 0; }
.note-history li { padding: 20px 0; border-bottom: 1px solid #e8ede9; }
.note-history li:last-child { border: 0; padding-bottom: 0; }
.note-meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 5px 12px; font-size: 11px; color: var(--notes-muted); margin-bottom: 9px; }
.note-author { font-weight: 600; overflow-wrap: anywhere; min-width: 0; }
.current-note-label { display: inline-block; color: #17683d; background: #e8f4ec; padding: 3px 9px; border-radius: 12px; font-size: 11px; font-weight: 600; margin-bottom: 10px; }
.note-actions { display: flex; align-items: center; gap: 18px; margin-top: 12px; }
.note-action { background: none; border: 0; padding: 4px 0; color: var(--notes-green); font-size: 12px; font-weight: 600; cursor: pointer; }
.note-action:hover { text-decoration: underline; }
.note-action:disabled { opacity: .5; cursor: default; }
.remove-action { color: #a13e35; }
.remove-confirmation { background: #fff4f1; padding: 12px; border-radius: 8px; margin-top: 12px; }
.remove-confirmation p { font-size: 12px !important; }
.note-history small { display: block; margin-top: 8px; overflow-wrap: anywhere; }
.note-history p { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 14px; line-height: 1.7; margin: 0; }
.notes-empty { text-align: center; padding: 65px 20px; color: var(--notes-muted); }
.empty-icon { display: grid; place-items: center; border-radius: 50%; background: #eaf1ed; color: #7d9a88; font-size: 30px; width: 76px; height: 76px; margin: 0 auto 20px; }
.notes-empty h3 { font-size: 20px; font-weight: 500; color: var(--notes-ink); margin: 0 0 10px; }
.notes-empty p { font-size: 14px; }
.history-empty { text-align: center; padding: 28px 10px 10px; color: var(--notes-muted); }
.history-empty > i { font-size: 24px; color: #9bb6a6; }
.history-empty h4 { font-size: 14px; font-weight: 500; margin: 12px 0 6px; }
.history-empty p { font-size: 12px; margin: 0; }
@media (max-width: 1100px) { .search-panel { align-items: stretch; flex-direction: column; gap: 18px; } .notes-grid { grid-template-columns: minmax(0,1fr) minmax(0,1.2fr); gap: 18px; } .notes-panel { padding: 20px; } .hamper-details .panel-heading { align-items: flex-start; flex-direction: column; } }
@media (max-width: 767px) { .notes-grid { grid-template-columns: minmax(0,1fr); } .notes-heading { align-items: flex-start; flex-direction: column; gap: 14px; } .notes-heading h2 { font-size: 26px; } .search-panel { padding: 20px; } .hamper-search { flex-direction: column; } .hamper-search .notes-primary { width: 100%; } .notes-heading p { font-size: 14px; } .composer-footer { align-items: flex-start; flex-direction: column; } .composer-footer .notes-primary { width: 100%; } .note-meta { flex-direction: column; } .notes-empty { padding: 40px 10px; } }
</style>
