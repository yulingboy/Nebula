<script setup lang="ts">
import { computed } from 'vue';
import { NotebookPen, Plus, Trash2 } from 'lucide-vue-next';
import { addNote, deleteNote, state } from '../store';

const selectedNote = computed(
  () => state.notes.find((note) => note.id === state.selectedNoteId) ?? null,
);

function selectNote(id: string) {
  state.selectedNoteId = id;
}

function markEdited() {
  if (selectedNote.value) selectedNote.value.updatedAt = '刚刚';
}

function excerpt(content: string) {
  return content.trim().replace(/\s+/g, ' ').slice(0, 46) || '空白笔记';
}
</script>

<template>
  <div class="notes-shell">
    <aside class="notes-list panel">
      <header class="notes-list-header">
        <div>
          <h2>我的笔记</h2>
          <p>{{ state.notes.length }} 条记录</p>
        </div>
        <button
          type="button"
          class="icon-button"
          aria-label="新建笔记"
          title="新建笔记"
          @click="addNote"
        >
          <Plus :size="18" />
        </button>
      </header>

      <div v-if="state.notes.length" class="note-list">
        <button
          v-for="note in state.notes"
          :key="note.id"
          type="button"
          class="note-list-item"
          :class="{ active: state.selectedNoteId === note.id }"
          @click="selectNote(note.id)"
        >
          <strong>{{ note.title || '未命名笔记' }}</strong>
          <span>{{ excerpt(note.content) }}</span>
          <small>{{ note.updatedAt }}</small>
        </button>
      </div>
      <div v-else class="empty-block">
        <NotebookPen :size="22" />
        <p>还没有笔记<br />写点什么吧。</p>
      </div>
    </aside>

    <section v-if="selectedNote" class="note-editor panel">
      <header class="note-editor-header">
        <span class="note-saved">
          <span class="saved-dot" />
          {{ selectedNote.updatedAt }}更新 · 自动保存
        </span>
        <button
          type="button"
          class="icon-button small danger-button"
          aria-label="删除当前笔记"
          title="删除当前笔记"
          @click="deleteNote(selectedNote.id)"
        >
          <Trash2 :size="16" />
        </button>
      </header>
      <input
        v-model="selectedNote.title"
        class="note-title-input"
        maxlength="60"
        placeholder="给笔记起个名字"
        aria-label="笔记标题"
        @input="markEdited()"
      />
      <textarea
        v-model="selectedNote.content"
        class="note-content-input"
        placeholder="写下灵感、会议记录或下一步计划…"
        aria-label="笔记内容"
        @input="markEdited()"
      />
      <footer class="note-editor-footer">
        <span>{{ selectedNote.content.length }} 个字符</span>
        <span>只保存在当前浏览器</span>
      </footer>
    </section>

    <section v-else class="note-editor panel note-editor-empty">
      <NotebookPen :size="28" />
      <h2>选择一条笔记开始编辑</h2>
      <p>或者点击左侧的加号新建一条记录。</p>
    </section>
  </div>
</template>
