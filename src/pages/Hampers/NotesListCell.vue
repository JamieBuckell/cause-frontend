<template>
  <div class="notes-list-cell">
    <template v-if="currentNote">
      <span class="current-label">Shown in scanner</span>
      <p>{{ currentNote.text }}</p>
    </template>
    <p v-else class="text-muted">No current scanner note</p>
    <details v-if="olderNotes.length">
      <summary>{{ olderNotes.length }} older {{ olderNotes.length === 1 ? 'note' : 'notes' }}</summary>
      <div v-for="note in olderNotes" :key="note.id" class="older-note">
        <p>{{ note.text }}</p>
        <small>{{ note.author }} · {{ date(note.createdAt) }}</small>
      </div>
    </details>
    <router-link :to="{ path: '/hampers/notes', query: { hamperId: rowData.hamperId } }">Manage notes</router-link>
  </div>
</template>
<script>
export default {
  props: { rowData: { type: Object, required: true } },
  computed: {
    currentNote() { return this.rowData.notes.find(note => note.id === this.rowData.currentNoteId); },
    olderNotes() { return this.rowData.notes.filter(note => note.id !== this.rowData.currentNoteId); },
  },
  methods: {
    date(value) { return new Date(value).toLocaleDateString('en-GB'); },
  },
};
</script>
<style scoped>
.notes-list-cell p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 5px 0 10px; font-size: 13px; line-height: 1.6; }
.current-label { display: inline-block; background: #e8f4ec; color: #17683d; border-radius: 12px; padding: 2px 8px; font-size: 11px; font-weight: 600; }
.notes-list-cell summary { cursor: pointer; color: #65736c; font-size: 12px; }
.older-note { padding: 10px 0; border-bottom: 1px solid #e1e7e3; }
.older-note small { color: #65736c; overflow-wrap: anywhere; }
.notes-list-cell a { display: inline-block; margin-top: 10px; color: #087849; font-weight: 600; font-size: 12px; }
</style>
