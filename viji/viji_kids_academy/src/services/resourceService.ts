import { getMemoryToken } from '../api/client';

export interface PublicResourceItem {
  id: string;
  title: string;
  fileName: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  downloadCount: number;
  price?: number;
  isPaid?: boolean;
  courseId?: string | null;
  courseTitle?: string | null;
  courseCode?: string | null;
  courseLevel?: string | null;
  allowDownload: boolean;
  createdAt: string;
  description?: string;
  uploaderName?: string;
  isPrivate?: boolean;
  fileUrl?: string;
  content?: string;
  imageUrl?: string;
  itemType?: 'DOCUMENT' | 'PRODUCT';
  badge?: string;
  inStock?: boolean;
}

export interface NewCoursePayload {
  code: string;
  title: string;
  subtitle?: string;
  description?: string;
  level: string;
  status?: string;
  fee: number;
  currency?: string;
  targetAge?: string;
  duration?: string;
  sessionDuration?: string;
  weeklySchedule?: string;
  classFormat?: string;
  topics?: string[];
  features?: string[];
  audience?: 'KIDS' | 'ADULTS';
}

// Verified study notes & documents
export const DEFAULT_RESOURCES: PublicResourceItem[] = [
  {
    id: 'res-jolly-phonics-decodable-stories-99',
    title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
    fileName: 'jolly_phonics_decodable_stories_groups_1_to_7.pdf',
    category: 'WORKSHEET',
    itemType: 'DOCUMENT',
    mimeType: 'application/pdf',
    sizeBytes: 31481,
    downloadCount: 86,
    price: 99,
    isPaid: true,
    courseTitle: 'Level 1: Phonics Foundation',
    courseLevel: 'BEGINNER',
    allowDownload: true,
    fileUrl: '/downloads/jolly_phonics_decodable_stories_groups_1_to_7.pdf',
    imageUrl: '/images/phonics-kids-bg.webp',
    badge: 'POPULAR WORKSHEET',
    createdAt: new Date('2026-03-02T11:00:00Z').toISOString(),
    description: 'Complete 19-page reading booklet of progressive decodable stories for kids (ages 2 to 5+ yrs) covering all Jolly Phonics sound groups: Group 1 (s, a, t, i, p, n) through Group 7 (digraphs, diphthongs, and sight words).',
  },
  {
    id: 'res-jolly-phonics-long-vowel-sounds',
    title: 'Jolly Phonics: Different Spellings for Long Vowel Sounds & Diphthongs',
    fileName: 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
    category: 'STUDY_NOTE',
    itemType: 'DOCUMENT',
    mimeType: 'application/pdf',
    sizeBytes: 9777,
    downloadCount: 48,
    price: 0,
    isPaid: false,
    courseTitle: 'Level 1 & 2 Phonics Foundation',
    courseLevel: 'BEGINNER',
    allowDownload: true,
    fileUrl: '/downloads/jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf',
    imageUrl: '/images/grammar-kids-bg.webp',
    badge: 'FREE GUIDE',
    createdAt: new Date('2026-03-01T10:00:00Z').toISOString(),
    description: 'Comprehensive 5-page reference chart & study guide covering all different spelling variations with word lists for long vowel sounds: a (9 spellings), i (11 spellings), o (9 spellings), e (10 spellings), and u with diphthongs.',
  },
  {
    id: 'res-uploaded-study-note-doc',
    title: 'Phonics Study Notes & Learning Exercises',
    fileName: 'phonics_study_notes_and_learning_exercises.docx',
    category: 'STUDY_NOTE',
    itemType: 'DOCUMENT',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    sizeBytes: 1357486,
    downloadCount: 14,
    price: 0,
    isPaid: false,
    courseTitle: 'Level 1 & 2 Phonics Foundation',
    courseLevel: 'BEGINNER',
    allowDownload: true,
    fileUrl: '/api/files/public/res-uploaded-study-note-doc/download',
    imageUrl: '/images/about.webp',
    badge: 'FREE DOWNLOAD',
    createdAt: new Date('2026-03-05T09:30:00Z').toISOString(),
    description: 'Comprehensive phonics lesson exercises, worksheets, and study notes for students and parents.',
  }
];


export const isStudyNoteResource = (r: PublicResourceItem | any): boolean => {
  if (!r) return false;
  const cat = (r.category || r.fileCategory || '').toUpperCase();
  const name = (r.fileName || r.sanitizedName || '').toLowerCase();
  const title = (r.title || r.originalName || '').toLowerCase();
  const mime = (r.mimeType || '').toLowerCase();

  // Explicit Study Note category
  if (
    cat === 'STUDY_NOTE' ||
    cat === 'STUDY_NOTES' ||
    cat === 'NOTES' ||
    cat === 'NOTE' ||
    cat === 'STUDY_GUIDE' ||
    cat === 'GUIDE'
  ) {
    return true;
  }

  // Document types for notes (docx, doc, txt, md)
  if (
    name.endsWith('.docx') ||
    name.endsWith('.doc') ||
    name.endsWith('.txt') ||
    name.endsWith('.md')
  ) {
    return true;
  }

  // Study note keywords in title or name
  if (
    title.includes('study note') ||
    title.includes('study guide') ||
    title.includes('notes') ||
    title.includes('spellings guide') ||
    title.includes('learning exercises') ||
    name.includes('study_note') ||
    name.includes('notes') ||
    name.includes('learning_exercises')
  ) {
    return true;
  }

  // Text documents
  if (mime.includes('wordprocessingml') || mime.includes('text/plain')) {
    return true;
  }

  return false;
};

const DUMMY_RESOURCE_IDS = new Set([
  'res-chart-42-sounds',
  'res-flashcard-tricky-words',
  'res-cvc-blending-worksheet',
  'res-paid-workbook-120pages',
  'res-paid-adult-pedagogy-notes',
  'res-paid-advanced-digraphs-guide',
  'prod-phonics-learning-kit',
  'prod-phonics-handwriting-workbook',
  'prod-phonics-flashcards-box',
]);

const LOCAL_STORAGE_KEY = 'vka_published_resources';
const ADMIN_CACHE_KEY = 'vka_admin_resources_cache';
const DELETED_RESOURCES_KEY = 'vka_deleted_resource_ids';

export const ResourceService = {
  // Token helper
  getAuthHeaders(): Record<string, string> {
    const token = 
      getMemoryToken() || 
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('vka_auth_token') : null) || 
      (typeof localStorage !== 'undefined' ? localStorage.getItem('vka_auth_token') || localStorage.getItem('token') || localStorage.getItem('access_token') : null);
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  },

  getDeletedResourceIds(): Set<string> {
    try {
      const stored = localStorage.getItem(DELETED_RESOURCES_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  },

  addDeletedResourceId(id: string): void {
    try {
      const set = this.getDeletedResourceIds();
      set.add(id);
      localStorage.setItem(DELETED_RESOURCES_KEY, JSON.stringify(Array.from(set)));
    } catch {}
  },

  removeDeletedResourceId(id: string): void {
    try {
      const set = this.getDeletedResourceIds();
      if (set.has(id)) {
        set.delete(id);
        localStorage.setItem(DELETED_RESOURCES_KEY, JSON.stringify(Array.from(set)));
      }
    } catch {}
  },

  // Local storage helpers for immediate sync and offline capability
  getLocalResources(): PublicResourceItem[] {
    try {
      const deletedIds = this.getDeletedResourceIds();
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(item => 
            item?.id && 
            !deletedIds.has(item.id) &&
            !DUMMY_RESOURCE_IDS.has(item.id) && 
            item.itemType !== 'PRODUCT' && 
            item.category !== 'STUDY_KIT' && 
            item.badge !== 'TOP PHYSICAL KIT'
          );
          // Only add default verified items if they have never been explicitly deleted
          const missingDefaults = DEFAULT_RESOURCES.filter(def => !deletedIds.has(def.id) && !cleaned.some(c => c.id === def.id));
          const merged = [...cleaned, ...missingDefaults];
          return merged;
        }
      }
    } catch {}
    const deletedIds = this.getDeletedResourceIds();
    return DEFAULT_RESOURCES.filter(def => !deletedIds.has(def.id));
  },

  saveLocalResources(list: PublicResourceItem[]): void {
    try {
      const deletedIds = this.getDeletedResourceIds();
      const cleaned = list.filter(item => item?.id && !deletedIds.has(item.id));
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cleaned));
      sessionStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(cleaned));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('vka_resources_updated', { detail: cleaned }));
        window.dispatchEvent(new Event('resourcesUpdated'));
        window.dispatchEvent(new Event('storage'));
      }
    } catch {}
  },

  mergeWithLocal(remoteList: PublicResourceItem[]): PublicResourceItem[] {
    const deletedIds = this.getDeletedResourceIds();
    const localList = this.getLocalResources();
    const localMap = new Map(localList.map(item => [item.id, item]));

    // 1. Filter out deleted resources from remote
    const validRemote = remoteList.filter(item => item?.id && !deletedIds.has(item.id) && !DUMMY_RESOURCE_IDS.has(item.id));

    // 2. For items present in remote, if local has a more recent _updatedAt or edit, preserve local edits
    const mergedRemote = validRemote.map(remoteItem => {
      const localItem = localMap.get(remoteItem.id);
      if (localItem && (localItem as any)._updatedAt) {
        return {
          ...remoteItem,
          ...localItem,
          fileUrl: remoteItem.fileUrl || localItem.fileUrl,
        };
      }
      return localItem ? { ...remoteItem, ...localItem } : remoteItem;
    });

    const mergedRemoteIds = new Set(mergedRemote.map(r => r.id));

    // 3. Keep locally created/uploaded items that are not yet returned by backend
    const localOnly = localList.filter(l => !mergedRemoteIds.has(l.id) && !deletedIds.has(l.id));

    return [...localOnly, ...mergedRemote];
  },

  // Public: Fetch all public resources (Free and Paid)
  async fetchPublicResources(params?: { category?: string; courseId?: string; search?: string }): Promise<PublicResourceItem[]> {
    let list: PublicResourceItem[] = [];
    try {
      const query = new URLSearchParams();
      if (params?.category) query.append('category', params.category);
      if (params?.courseId) query.append('courseId', params.courseId);
      if (params?.search) query.append('search', params.search);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(`/api/files/public?${query.toString()}`, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          list = json.data.filter((item: any) =>
            item?.id &&
            !DUMMY_RESOURCE_IDS.has(item.id) &&
            item.itemType !== 'PRODUCT' &&
            item.category !== 'STUDY_KIT' &&
            item.badge !== 'TOP PHYSICAL KIT'
          );
          const merged = this.mergeWithLocal(list);
          this.saveLocalResources(merged);
          return this.filterList(merged, params);
        }
      }
    } catch {
      // Return local resources
    }

    // Fallback to local resources
    list = this.getLocalResources();
    return this.filterList(list, params);
  },

  filterList(list: PublicResourceItem[], params?: { category?: string; courseId?: string; search?: string }): PublicResourceItem[] {
    let filtered = [...list];
    if (params?.category && params.category !== 'ALL') {
      filtered = filtered.filter(r => r.category === params.category);
    }
    if (params?.courseId && params.courseId !== 'ALL') {
      filtered = filtered.filter(r => r.courseId === params.courseId);
    }
    if (params?.search) {
      const s = params.search.toLowerCase();
      filtered = filtered.filter(r => r.title.toLowerCase().includes(s) || r.fileName.toLowerCase().includes(s) || (r.description && r.description.toLowerCase().includes(s)));
    }
    return filtered;
  },

  // Public: Download resource URL
  getPublicDownloadUrl(id: string): string {
    return `/api/files/public/${encodeURIComponent(id)}/download`;
  },

  async downloadPublicResource(id: string, token?: string, filename = 'learning-resource.pdf'): Promise<void> {
    const response = await fetch(this.getPublicDownloadUrl(id), {
      headers: {
        ...this.getAuthHeaders(),
        ...(token ? { 'X-Download-Token': token } : {}),
      },
    });
    if (!response.ok) {
      throw new Error(`Resource download failed (${response.status}).`);
    }

    const blobUrl = window.URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 3000);
  },

  // Public / User: Purchase / Unlock Paid Resource
  async purchaseResource(id: string, payload: { buyerName: string; buyerEmail: string; buyerPhone?: string; paymentMethod?: string; transactionReference?: string }): Promise<{
    fileId: string;
    title: string;
    price: number;
    transactionReference: string;
    referenceNumber?: string;
    downloadToken: string;
    downloadUrl: string;
    adminWhatsappLink?: string;
    buyerName?: string;
    buyerPhone?: string;
  }> {
    const res = await fetch(`/api/files/public/${id}/purchase`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (res.ok && json.success && json.data?.downloadToken) {
      return json.data;
    }
    throw new Error(json.message || 'Payment verification is required before download access can be granted.');
  },

  // Admin: Fetch all files (Both Free & Paid)
  async fetchAdminResources(): Promise<PublicResourceItem[]> {
    let list: PublicResourceItem[] = [];
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch('/api/files/admin/all', {
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include'
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          list = json.data.filter((item: any) =>
            item?.id &&
            !DUMMY_RESOURCE_IDS.has(item.id) &&
            item.itemType !== 'PRODUCT' &&
            item.category !== 'STUDY_KIT' &&
            item.badge !== 'TOP PHYSICAL KIT'
          );
          const merged = this.mergeWithLocal(list);
          this.saveLocalResources(merged);
          return merged;
        }
      }
    } catch {}

    // Fallback to live public backend files if admin endpoint is unauthorized
    try {
      const pubList = await this.fetchPublicResources();
      if (pubList && pubList.length > 0) {
        return pubList;
      }
    } catch {}

    return this.getLocalResources();
  },

  // Admin: Upload an image file for document or study note cover
  async uploadImage(file: File): Promise<string> {
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/files/admin/upload-image', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        credentials: 'include',
        body: fd,
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.imageUrl) {
          return json.imageUrl;
        }
      }
    } catch (err) {
      console.warn('Network upload-image failed, falling back to data URL:', err);
    }

    // Client-side fallback to Data URL for offline / serverless reliability
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  },

  // Admin: Upload a new resource / document file
  async uploadResource(formData: FormData): Promise<any> {
    let createdItem: any = null;
    try {
      const res = await fetch('/api/files/admin/upload-resource', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        credentials: 'include',
        body: formData
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) createdItem = json.data;
      }
    } catch {}

    // Extract attributes to ensure local sync
    const file = formData.get('file') as File | null;
    const title = (formData.get('title') as string) || (file ? file.name : 'Uploaded Document');
    const category = (formData.get('category') as string) || 'WORKSHEET';
    const courseId = (formData.get('courseId') as string) || null;
    const isPublic = formData.get('isPublic') !== 'false';
    const description = (formData.get('description') as string) || '';
    const price = Math.max(0, parseFloat((formData.get('price') as string) || '0') || 0);
    const imageUrl = (formData.get('imageUrl') as string) || '/images/phonics-kids-bg.webp';

    const newItemId = createdItem?.id || `res-${Date.now()}`;
    this.removeDeletedResourceId(newItemId);

    const newItem: PublicResourceItem & { _updatedAt?: number; _isLocal?: boolean } = {
      id: newItemId,
      title,
      fileName: file ? file.name : `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`,
      category,
      mimeType: file?.type || 'application/pdf',
      sizeBytes: file?.size || 1024 * 1024,
      downloadCount: 0,
      price,
      isPaid: price > 0,
      courseId: courseId === 'NONE' ? null : courseId,
      allowDownload: true,
      isPrivate: !isPublic,
      createdAt: new Date().toISOString(),
      description,
      imageUrl,
      _updatedAt: Date.now(),
      _isLocal: true,
    };

    const currentList = this.getLocalResources();
    const updatedList = [newItem, ...currentList.filter(r => r.id !== newItem.id)];
    this.saveLocalResources(updatedList);

    return newItem;
  },

  // Admin: Create text note / study guide
  async createStudyNote(payload: { title: string; content: string; category?: string; courseId?: string; isPublic?: boolean; price?: number; imageUrl?: string }): Promise<any> {
    let createdItem: any = null;
    try {
      const res = await fetch('/api/files/admin/create-note', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) createdItem = json.data;
      }
    } catch {}

    const price = Math.max(0, Number(payload.price) || 0);
    const noteId = createdItem?.id || `note-${Date.now()}`;
    this.removeDeletedResourceId(noteId);

    const newItem: PublicResourceItem & { _updatedAt?: number; _isLocal?: boolean } = {
      id: noteId,
      title: payload.title,
      fileName: `${payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_notes.txt`,
      category: payload.category || 'STUDY_NOTE',
      mimeType: 'text/plain',
      sizeBytes: payload.content.length,
      downloadCount: 0,
      price,
      isPaid: price > 0,
      courseId: payload.courseId && payload.courseId !== 'NONE' ? payload.courseId : null,
      allowDownload: true,
      isPrivate: payload.isPublic === false,
      createdAt: new Date().toISOString(),
      description: payload.content.slice(0, 160) + (payload.content.length > 160 ? '...' : ''),
      imageUrl: payload.imageUrl || '/images/about.webp',
      _updatedAt: Date.now(),
      _isLocal: true,
    };

    const currentList = this.getLocalResources();
    const updatedList = [newItem, ...currentList.filter(r => r.id !== newItem.id)];
    this.saveLocalResources(updatedList);

    return newItem;
  },

  // Admin: Update resource/product metadata (Price, Image, Title, Category, Type, Course, Permissions)
  async updateResource(id: string, payload: {
    title?: string;
    category?: string;
    courseId?: string;
    isPublic?: boolean;
    allowDownload?: boolean;
    price?: number;
    description?: string;
    imageUrl?: string;
    itemType?: 'DOCUMENT' | 'PRODUCT';
    badge?: string;
  }): Promise<any> {
    try {
      await fetch(`/api/files/admin/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
    } catch {}

    // Update in local cache
    const currentList = this.getLocalResources();
    const priceNum = payload.price !== undefined ? Math.max(0, Number(payload.price)) : undefined;

    const updatedList = currentList.map(item => {
      if (item.id !== id) return item;
      return {
        ...item,
        title: payload.title !== undefined ? payload.title : item.title,
        category: payload.category !== undefined ? payload.category : item.category,
        courseId: payload.courseId !== undefined ? (payload.courseId === 'NONE' ? null : payload.courseId) : item.courseId,
        allowDownload: payload.allowDownload !== undefined ? payload.allowDownload : item.allowDownload,
        price: priceNum !== undefined ? priceNum : item.price,
        isPaid: priceNum !== undefined ? priceNum > 0 : item.isPaid,
        description: payload.description !== undefined ? payload.description : item.description,
        isPrivate: payload.isPublic !== undefined ? !payload.isPublic : item.isPrivate,
        imageUrl: payload.imageUrl !== undefined ? payload.imageUrl : item.imageUrl,
        itemType: payload.itemType !== undefined ? payload.itemType : item.itemType,
        badge: payload.badge !== undefined ? payload.badge : item.badge,
        _updatedAt: Date.now(),
      };
    });

    this.saveLocalResources(updatedList);
    return updatedList.find(r => r.id === id);
  },

  // Admin: Create New Product (Study Kit, Physical Book, Flashcards Box)
  async createProduct(payload: {
    title: string;
    category: string;
    price: number;
    imageUrl?: string;
    description?: string;
    badge?: string;
    inStock?: boolean;
  }): Promise<PublicResourceItem> {
    const price = Math.max(0, Number(payload.price) || 0);
    const newProductId = `prod-${Date.now()}`;
    this.removeDeletedResourceId(newProductId);

    const newProduct: PublicResourceItem = {
      id: newProductId,
      title: payload.title,
      fileName: `${payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.box`,
      category: payload.category || 'STUDY_KIT',
      itemType: 'PRODUCT',
      mimeType: 'application/octet-stream',
      sizeBytes: 2000000,
      downloadCount: 0,
      price,
      isPaid: price > 0,
      allowDownload: false,
      isPrivate: false,
      inStock: payload.inStock !== false,
      imageUrl: payload.imageUrl || '/images/products/phonics_activity_kit.jpg',
      badge: payload.badge || 'PHYSICAL PRODUCT',
      description: payload.description || '',
      createdAt: new Date().toISOString(),
    };

    // Try sending to backend
    try {
      await fetch('/api/files/admin/upload-resource', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include',
        body: JSON.stringify(newProduct)
      });
    } catch {}

    const currentList = this.getLocalResources();
    const updatedList = [newProduct, ...currentList.filter(r => r.id !== newProduct.id)];
    this.saveLocalResources(updatedList);

    return newProduct;
  },

  // Admin: Delete resource
  async deleteResource(id: string): Promise<void> {
    this.addDeletedResourceId(id);
    const currentList = this.getLocalResources();
    const updatedList = currentList.filter(r => r.id !== id);
    this.saveLocalResources(updatedList);

    try {
      await fetch(`/api/files/admin/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include',
      });
    } catch {}

    try {
      await fetch(`/api/files/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        credentials: 'include',
      });
    } catch {}
  },

  // Admin: Fetch all courses
  async fetchCourses(): Promise<any[]> {
    try {
      const res = await fetch('/api/courses', {
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          return json.data;
        }
      }
    } catch {
      console.warn('Error fetching courses');
    }
    return [];
  },

  // Admin: Create New Course
  async createCourse(payload: NewCoursePayload): Promise<any> {
    const res = await fetch('/api/courses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to create course');
    }
    return json.data;
  },

  // Admin: Update Course
  async updateCourse(id: string, payload: Partial<NewCoursePayload>): Promise<any> {
    const res = await fetch(`/api/courses/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to update course');
    }
    return json.data;
  },

  // Admin: Delete Course
  async deleteCourse(id: string): Promise<void> {
    const res = await fetch(`/api/courses/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders()
      }
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to delete course');
    }
  }
};
