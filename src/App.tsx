import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import {
  Folder,
  FolderPlus,
  FilePlus2,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileArchive,
  CheckSquare,
  Bell,
  MessageSquare,
  Sparkles,
  Lock,
  Unlock,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Plus,
  Trash2,
  Archive,
  ArchiveRestore,
  Calendar,
  LogOut,
  Send,
  CheckCircle2,
  CircleDot,
  Circle,
  X,
  KeyRound,
  UserPlus,
  LogIn,
  Upload,
  FolderUp,
  Download,
  HardDrive,
  Link2,
  ArrowRight,
  Layers,
  ShieldCheck,
  Compass,
  Search,
  Users,
  Check,
  Clock,
  Zap,
  UserMinus,
  Eye,
  History,
  Copy,
  FileCode2,
  GitBranch,
  Paperclip,
  Image as ImageIcon,
  Monitor,
} from 'lucide-react';
import {
  WorkspaceData,
  StudentAccount,
  ProjectItem,
  ProjectInvitation,
  FolderItem,
  DocumentItem,
  TaskItem,
  NoticeItem,
  ChatMessageItem,
  ActivityLogItem,
  ActivityActionKind,
  InAppNotificationItem,
  TeacherShowcaseData,
  TaskStatus,
  NoticePriority,
  DesktopPreferencesState,
  DesktopWidgetConfig,
  MAX_ACTIVE_PROJECTS,
  MAX_PROJECT_STORAGE_BYTES,
  MAX_SINGLE_FILE_BYTES,
} from './types';
import {
  auth,
  initAuth,
  signInWithGoogleAccount,
  googleSignIn,
  logoutGoogle,
  cleanUsername,
  getMyUserProfileFromFirestore,
  syncUserProfileToFirestore,
  subscribeToDirectoryUsers,
  subscribeToClassProjects,
  syncProjectToFirestore,
  updateProjectGithubUrlInFirestore,
  joinProjectInFirestore,
  joinProjectByIdInFirestore,
  removeMemberFromProjectInFirestore,
  deleteProjectFromFirestore,
  syncProjectWorkspaceStateToFirestore,
  subscribeToProjectWorkspaceState,
  initProjectChatStateInFirestore,
  sendProjectChatMessageInFirestore,
  subscribeToProjectChat,
  createProjectInvitationInFirestore,
  respondToInvitationInFirestore,
  subscribeToUserInvitations,
  syncProjectShowcaseToFirestore,
  getPublicProjectShowcaseFromFirestore,
  createInAppNotificationInFirestore,
  markInAppNotificationReadInFirestore,
  subscribeToInAppNotifications,
  syncFolderToFirestore,
  syncDocumentToFirestore,
  syncTaskToFirestore,
  syncNoticeToFirestore,
  syncMessageToFirestore,
  deleteFromFirestoreSubcollection,
  saveDesktopPreferencesToFirestore,
  subscribeToDesktopPreferences,
} from './firebase';
import {
  createDriveFolder,
  deleteDriveItem,
  uploadFileToGoogleDrive,
  exportGoogleWorkspaceFileBlob,
  parseGoogleDocId,
  normalizeGoogleShareUrl,
  buildGoogleSharingHelperUrl,
  makeDriveFileSharedWithLink,
  detectGoogleUrlPrivacyStatus,
  getFileExtension,
  getGoogleEditorKind,
  getGoogleEditorLabel,
  formatBytes,
} from './services/googleWorkspace';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ChikiOnboardingModal } from './components/ChikiOnboardingModal';
import { LegalPages } from './components/LegalPages';
import { UserInvitePicker } from './components/UserInvitePicker';
import { ActivityLogDrawer } from './components/ActivityLogDrawer';
import { ProjectStatsTab } from './components/ProjectStatsTab';
import {
  CodeMarkdownViewerModal,
  canOpenInBuiltInViewer,
  isZipArchiveFile,
} from './components/CodeMarkdownViewerModal';
import { GitHubRepoWidget } from './components/GitHubRepoWidget';
import { NotificationsBellPanel } from './components/NotificationsBellPanel';
import { TeacherModeView } from './components/TeacherModeView';
import { AiRichMessage, AiAttachmentPreview } from './components/AiRichMessage';
import { BrandLogo } from './components/BrandLogo';
import { DesktopAppModal } from './components/DesktopAppModal';
import { DesktopAuthPage } from './components/DesktopAuthPage';
import { DesktopWidgetCard } from './components/DesktopWidgetCard';
import {
  cancelDesktopBrowserLogin,
  closeDesktopWidgetWindow,
  copyTextToClipboard,
  DesktopBrowserLoginPromptState,
  focusMainDesktopWindow,
  isTauriDesktopApp,
  loadLocalDesktopPrefs,
  normalizeDesktopPrefs,
  openDesktopWidgetWindow,
  saveLocalDesktopPrefs,
  sendDesktopNotification,
  setDesktopWidgetPinned,
  subscribeDesktopLoginPrompt,
  triggerWindowsInstallerDownload,
} from './services/desktopBridge';

type BentoSectionTab =
  | 'overview'
  | 'files'
  | 'tasks'
  | 'notices'
  | 'assistant'
  | 'stats'
  | 'projects'
  | 'explore';

interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => Promise<void> | void;
}

// Helper to read a File as Data URL (base64) so it can be downloaded/extracted later
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

// Helper to read text content from code/markdown/text files for built-in viewer & AI context
function readFileTextSnippet(file: File, ext: string): Promise<string> {
  const textExts = new Set([
    'txt',
    'md',
    'csv',
    'json',
    'sql',
    'py',
    'sh',
    'js',
    'jsx',
    'ts',
    'tsx',
    'html',
    'css',
    'yaml',
    'yml',
  ]);
  if (!textExts.has(ext) || file.size > 300 * 1024) {
    return Promise.resolve(
      `Archivo .${ext.toUpperCase()} (${formatBytes(file.size)}) subido al proyecto.`
    );
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').slice(0, 12000));
    reader.onerror = () => resolve(`Archivo .${ext.toUpperCase()}`);
    reader.readAsText(file);
  });
}

// Converts a base64 Data URL back to a Blob for downloading or zipping
function dataUrlToBlob(
  dataUrl: string,
  fallbackText = '',
  mimeType = 'application/octet-stream'
): Blob {
  if (dataUrl && dataUrl.startsWith('data:')) {
    const parts = dataUrl.split(',');
    const meta = parts[0] || '';
    const base64 = parts[1] || '';
    const mimeMatch = meta.match(/data:([^;]+);/);
    const detectedMime = mimeMatch ? mimeMatch[1] : mimeType;
    try {
      const binary = window.atob(base64);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
      }
      return new Blob([array], { type: detectedMime });
    } catch {
      return new Blob([fallbackText], { type: 'text/plain;charset=utf-8' });
    }
  }
  return new Blob([fallbackText || ''], { type: mimeType });
}

const LOCAL_WORKSPACE_STORAGE_KEY = 'chikihub_workspace_prod_v4';
const LOCAL_SELECTED_PROJECT_KEY = 'chikihub_selected_project_v4';
const LOCAL_UNLOCKED_PROJECTS_KEY = 'chikihub_unlocked_projects_v4';

const DEFAULT_WORKSPACE_FALLBACK: WorkspaceData = {
  users: [],
  projects: [],
  folders: [],
  documents: [],
  tasks: [],
  notices: [],
  snippets: [],
  messages: [],
  activities: [],
  invitations: [],
};

function normalizeWorkspaceData(raw: Partial<WorkspaceData> | null | undefined): WorkspaceData {
  return {
    users: Array.isArray(raw?.users) ? raw!.users : [],
    projects: Array.isArray(raw?.projects) ? raw!.projects : [],
    folders: Array.isArray(raw?.folders) ? raw!.folders : [],
    documents: Array.isArray(raw?.documents) ? raw!.documents : [],
    tasks: Array.isArray(raw?.tasks) ? raw!.tasks : [],
    notices: Array.isArray(raw?.notices) ? raw!.notices : [],
    snippets: Array.isArray(raw?.snippets) ? raw!.snippets : [],
    messages: Array.isArray(raw?.messages) ? raw!.messages : [],
    activities: Array.isArray(raw?.activities) ? raw!.activities : [],
    invitations: Array.isArray(raw?.invitations) ? raw!.invitations : [],
  };
}

function getInitialLocalWorkspace(): WorkspaceData {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return normalizeWorkspaceData(parsed);
      }
    }
  } catch {
    // ignore parse errors
  }
  return DEFAULT_WORKSPACE_FALLBACK;
}

// Guaranteed localStorage persistence with automatic oversized-blob fallback so
// accounts, projects, links, folders, tasks, notices and invitations NEVER fail to save.
function persistWorkspaceLocally(ws: WorkspaceData) {
  try {
    localStorage.setItem(LOCAL_WORKSPACE_STORAGE_KEY, JSON.stringify(ws));
  } catch {
    try {
      const compactWs: WorkspaceData = {
        ...ws,
        documents: ws.documents.map((d) => ({
          ...d,
          fileDataUrl: d.fileDataUrl && d.fileDataUrl.length <= 200000 ? d.fileDataUrl : '',
        })),
      };
      localStorage.setItem(LOCAL_WORKSPACE_STORAGE_KEY, JSON.stringify(compactWs));
    } catch {
      // ignore if browser blocks storage completely
    }
  }
}

function mergeById<T extends { id: string }>(localArr: T[], incomingArr: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of localArr) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of incomingArr) {
    if (item?.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

function mergeUsersByUsername(
  localUsers: StudentAccount[],
  incomingUsers: StudentAccount[]
): StudentAccount[] {
  const map = new Map<string, StudentAccount>();
  for (const u of localUsers) {
    const key = u.username.toLowerCase().trim();
    if (key) map.set(key, u);
  }
  for (const u of incomingUsers) {
    const key = u.username.toLowerCase().trim();
    if (!key) continue;
    const prev = map.get(key);
    if (prev) {
      map.set(key, {
        ...prev,
        displayName: u.displayName || prev.displayName,
        role: u.role || prev.role,
        firebaseUid: u.firebaseUid || prev.firebaseUid,
        // Keep local passwordHash if incoming cloud profile omits PII/password
        passwordHash: prev.passwordHash || u.passwordHash,
      });
    } else {
      map.set(key, u);
    }
  }
  return Array.from(map.values());
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(() => getInitialLocalWorkspace());
  const workspaceRef = useRef<WorkspaceData>(workspace);
  workspaceRef.current = workspace;
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState<boolean>(true);

  // Public SPA Routing for Google OAuth Brand Verification (/privacidad, /terminos)
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/'
  );

  const navigateTo = useCallback((path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      setCurrentPath(path.toLowerCase());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname.toLowerCase());
      const params = new URLSearchParams(window.location.search);
      setIsTeacherMode(params.get('modo') === 'profesor');
      setTeacherUrlProjectId(params.get('proyecto') || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // 6 Animated Bento Onboarding Cards (Shown automatically the first time a user visits the web or opens the app)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const path = window.location.pathname.toLowerCase();
      if (
        path === '/desktop-auth' ||
        path === '/widget' ||
        path === '/privacidad' ||
        path === '/terminos'
      ) {
        return false;
      }
      const params = new URLSearchParams(window.location.search);
      if (params.get('modo') === 'profesor') return false;
      if (localStorage.getItem('chikihub_logged_user')) return false;
      return localStorage.getItem('chikihub_onboarding_seen_v4') !== 'true';
    } catch {
      return false;
    }
  });

  // Desktop Browser Login Relay Prompt State (ACL-independent real-time Firestore relay)
  const [desktopLoginPrompt, setDesktopLoginPromptState] =
    useState<DesktopBrowserLoginPromptState | null>(null);
  const [copiedDesktopAuthLink, setCopiedDesktopAuthLink] = useState<boolean>(false);

  useEffect(() => {
    return subscribeDesktopLoginPrompt((prompt) => {
      setDesktopLoginPromptState(prompt);
      if (prompt?.copiedAutomatically) {
        setCopiedDesktopAuthLink(true);
        window.setTimeout(() => setCopiedDesktopAuthLink(false), 3200);
      } else {
        setCopiedDesktopAuthLink(false);
      }
    });
  }, []);

  const handleCopyDesktopAuthUrl = useCallback(async (url: string) => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedDesktopAuthLink(true);
      window.setTimeout(() => setCopiedDesktopAuthLink(false), 2600);
    }
  }, []);

  // Student Account Session
  const [currentUser, setCurrentUser] = useState<StudentAccount | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    getInitialLocalWorkspace().users.length === 0 ? 'register' : 'login'
  );
  const [authUsername, setAuthUsername] = useState<string>('');
  const [authDisplayName, setAuthDisplayName] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authRole, setAuthRole] = useState<string>('Estudiante de Informática');
  const [authError, setAuthError] = useState<string>('');
  const [firebaseAuthChecked, setFirebaseAuthChecked] = useState<boolean>(false);
  const [needsProfileSetup, setNeedsProfileSetup] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  // Google Workspace OAuth & Firebase Auth State
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState<boolean>(false);
  const [syncBannerMessage, setSyncBannerMessage] = useState<string | null>(null);
  const [isSyncingDrive, setIsSyncingDrive] = useState<boolean>(false);
  const [isExtractingZip, setIsExtractingZip] = useState<boolean>(false);
  const activeProjectIdRef = useRef<string>('');
  const [googlePromptModal, setGooglePromptModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    isFirstTime?: boolean;
    onContinueLocal?: () => void;
    continueLocalLabel?: string;
  }>({
    isOpen: false,
    title: '',
    description: '',
  });

  // Hidden file & folder upload inputs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Active Project & Access Control (persisted in localStorage)
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_SELECTED_PROJECT_KEY) || '';
    } catch {
      return '';
    }
  });
  const [unlockedProjectIds, setUnlockedProjectIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_UNLOCKED_PROJECTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [passwordPromptProject, setPasswordPromptProject] = useState<ProjectItem | null>(null);
  const [projectPasswordInput, setProjectPasswordInput] = useState<string>('');
  const [projectPasswordError, setProjectPasswordError] = useState<string>('');

  // Notifications Center & Real-Time On-Screen Invitation Toast
  const [showNotificationsPanel, setShowNotificationsPanel] = useState<boolean>(false);
  const [liveInviteToast, setLiveInviteToast] = useState<ProjectInvitation | null>(null);
  const seenInviteIdsRef = useRef<Set<string>>(new Set());
  const [cloudNotifications, setCloudNotifications] = useState<InAppNotificationItem[]>([]);
  const [readDeadlineIds, setReadDeadlineIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('chikihub_read_deadlines_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Modular Enhancement States: Teacher Mode (?modo=profesor), Activity Drawer, Code/MD Viewer
  const [isTeacherMode, setIsTeacherMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('modo') === 'profesor';
  });
  const [teacherUrlProjectId, setTeacherUrlProjectId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('proyecto') || '';
  });
  const [publicShowcase, setPublicShowcase] = useState<TeacherShowcaseData | null>(null);
  const [isLoadingPublicShowcase, setIsLoadingPublicShowcase] = useState<boolean>(false);
  const [publicShowcaseNotFound, setPublicShowcaseNotFound] = useState<boolean>(false);
  const [copiedTeacherLink, setCopiedTeacherLink] = useState<boolean>(false);
  const [showActivityDrawer, setShowActivityDrawer] = useState<boolean>(false);
  const [viewerDocItem, setViewerDocItem] = useState<DocumentItem | null>(null);

  // Windows Desktop App (Tauri v2), iOS-Style Desktop Widgets & PC Notifications
  const [showDesktopAppModal, setShowDesktopAppModal] = useState<boolean>(false);
  const [showInstallerPendingModal, setShowInstallerPendingModal] = useState<boolean>(false);
  const [isCheckingInstallerDownload, setIsCheckingInstallerDownload] = useState<boolean>(false);
  const [desktopPrefs, setDesktopPrefs] = useState<DesktopPreferencesState>(() =>
    loadLocalDesktopPrefs()
  );
  const desktopWidgetsAutoOpenedRef = useRef<boolean>(false);
  const desktopNotifsBootstrappedRef = useRef<boolean>(false);
  const seenDesktopChatIdsRef = useRef<Set<string>>(new Set());
  const seenDesktopNoticeIdsRef = useRef<Set<string>>(new Set());
  const seenDesktopCloudNotifIdsRef = useRef<Set<string>>(new Set());
  const seenDesktopInviteIdsRef = useRef<Set<string>>(new Set());
  const seenDesktopDeadlineKeysRef = useRef<Set<string>>(new Set());

  // Explore Projects Search & Filter
  const [exploreSearchQuery, setExploreSearchQuery] = useState<string>('');
  const [exploreFilter, setExploreFilter] = useState<'all' | 'open' | 'protected' | 'others'>(
    'all'
  );

  // Beginner-Friendly Navigation (Default directly to 'files' inside the project)
  const [activeSection, setActiveSection] = useState<BentoSectionTab>('files');
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');

  // Create File from Google Docs/Sheets/Slides Share Link Modal
  const [showCreateGoogleFileModal, setShowCreateGoogleFileModal] = useState<boolean>(false);
  const [newGoogleFileName, setNewGoogleFileName] = useState<string>('');
  const [newGoogleFileUrl, setNewGoogleFileUrl] = useState<string>('');
  const [newGoogleFileKind, setNewGoogleFileKind] = useState<'docs' | 'sheets' | 'slides'>('docs');
  const [newGoogleFileNotes, setNewGoogleFileNotes] = useState<string>('');
  const [newGoogleFileAssignee, setNewGoogleFileAssignee] = useState<string>('');
  const [newGoogleFileError, setNewGoogleFileError] = useState<string>('');

  // Link Shared Google Doc/Sheet/Slide Modal & Private Link Detection Alert
  const [linkingDocItem, setLinkingDocItem] = useState<DocumentItem | null>(null);
  const [linkGoogleUrlInput, setLinkGoogleUrlInput] = useState<string>('');
  const [privateDriveAlert, setPrivateDriveAlert] = useState<{
    docId: string;
    docTitle: string;
    googleDocId: string;
    helperUrl: string;
    docItem: DocumentItem;
  } | null>(null);

  // Modals for Project, Folder, Task, Notice
  const [showProjectModal, setShowProjectModal] = useState<boolean>(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [projName, setProjName] = useState<string>('');
  const [projSubject, setProjSubject] = useState<string>('');
  const [projDesc, setProjDesc] = useState<string>('');
  const [projDueDate, setProjDueDate] = useState<string>('2026-12-15');
  const [projGithubUrl, setProjGithubUrl] = useState<string>('');
  const [projHasPassword, setProjHasPassword] = useState<boolean>(true);
  const [projPassword, setProjPassword] = useState<string>('');
  const [selectedInviteUsers, setSelectedInviteUsers] = useState<StudentAccount[]>([]);

  const [showFolderModal, setShowFolderModal] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');

  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | TaskStatus>('all');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState<string>('all');
  const [showTaskModal, setShowTaskModal] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskDesc, setNewTaskDesc] = useState<string>('');
  const [newTaskAssignee, setNewTaskAssignee] = useState<string>('');
  const [newTaskDueDate, setNewTaskDueDate] = useState<string>('2026-11-30');
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('pending');

  const [noticeArchiveView, setNoticeArchiveView] = useState<'active' | 'archived'>('active');
  const [showNoticeModal, setShowNoticeModal] = useState<boolean>(false);
  const [newNoticeTitle, setNewNoticeTitle] = useState<string>('');
  const [newNoticeMessage, setNewNoticeMessage] = useState<string>('');
  const [newNoticePriority, setNewNoticePriority] = useState<NoticePriority>('important');
  const [newNoticeTarget, setNewNoticeTarget] = useState<string>('all');

  // AI & Real-Time Chat state
  const [commMode, setCommMode] = useState<'ai' | 'chat'>('ai');
  const [chatInput, setChatInput] = useState<string>('');
  const [liveChatByProject, setLiveChatByProject] = useState<Record<string, ChatMessageItem[]>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastViewedProjectRef = useRef<{ id: string; name: string } | null>(null);
  const [aiMessages, setAiMessages] = useState<
    {
      id: string;
      role: 'user' | 'assistant';
      text: string;
      timestamp: string;
      attachments?: AiAttachmentPreview[];
    }[]
  >([
    {
      id: 'welcome_ai',
      role: 'assistant',
      text: '## Asistente Técnico del Proyecto\nSoy la IA exclusiva de este espacio de trabajo. Conozco vuestras **{azul:carpetas}**, **{cian:archivos}**, **{verde:tareas}** y **{ambar:avisos}**.\n\n- Pídeme **estadísticas visuales**, tablas comparativas o el árbol limpio de carpetas.\n- Sube **imágenes, PDFs, Word (.docx), código o .ZIP** usando el botón de adjuntar.\n- Activa **Gráfico / Imagen** para generar diagramas e ilustraciones descargables en **PNG y SVG**.',
      timestamp: 'Ahora',
    },
  ]);
  const [aiQuestion, setAiQuestion] = useState<string>('');
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [aiAttachments, setAiAttachments] = useState<
    (AiAttachmentPreview & { dataBase64?: string; textContent?: string })[]
  >([]);
  const [aiVisualMode, setAiVisualMode] = useState<boolean>(false);
  const [isDraggingAiFile, setIsDraggingAiFile] = useState<boolean>(false);
  const aiFileInputRef = useRef<HTMLInputElement | null>(null);
  const aiEndRef = useRef<HTMLDivElement | null>(null);

  // Confirmation Dialog
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    title: '',
    description: '',
    confirmLabel: 'Confirmar',
    onConfirm: () => {},
  });

  const showToast = useCallback((msg: string) => {
    setSyncBannerMessage(msg);
    window.setTimeout(() => {
      setSyncBannerMessage((prev) => (prev === msg ? null : prev));
    }, 4200);
  }, []);

  // Persist selectedProjectId and unlockedProjectIds across refreshes
  useEffect(() => {
    try {
      if (selectedProjectId) {
        localStorage.setItem(LOCAL_SELECTED_PROJECT_KEY, selectedProjectId);
      }
    } catch {
      // ignore
    }
  }, [selectedProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_UNLOCKED_PROJECTS_KEY, JSON.stringify(unlockedProjectIds));
    } catch {
      // ignore
    }
  }, [unlockedProjectIds]);

  // Load initial local cache quickly (real-time cloud sync takes over as soon as Google Auth resolves)
  useEffect(() => {
    const localData = getInitialLocalWorkspace();
    setWorkspace(localData);
    const savedProjId = localStorage.getItem(LOCAL_SELECTED_PROJECT_KEY);
    if (savedProjId) {
      setSelectedProjectId(savedProjId);
    }
    setIsLoadingWorkspace(false);
  }, []);

  const hydratingUidRef = useRef<string | null>(null);

  // Shared immediate session hydrator: transitions straight into workspace OR first-time @username setup (zero refresh!)
  const hydrateGoogleSession = useCallback(
    async (
      user: { uid: string; email?: string | null; displayName?: string | null },
      token: string | null
    ) => {
      if (!user?.uid) return;
      setFirebaseUid(user.uid);
      setGoogleUserEmail(user.email || 'Conectado con Google');
      if (token) setGoogleAccessToken(token);

      // Avoid parallel duplicate fetches for the same UID
      if (hydratingUidRef.current === user.uid) return;
      hydratingUidRef.current = user.uid;

      try {
        const cloudProfile = await getMyUserProfileFromFirestore(user.uid);
        // Make sure auth user hasn't signed out while awaiting
        if (auth.currentUser?.uid !== user.uid) return;

        if (cloudProfile) {
          setCurrentUser(cloudProfile);
          setNeedsProfileSetup(false);
          setAuthError('');
          localStorage.setItem('chikihub_logged_user', cloudProfile.username);
        } else {
          // First time signing in with this Google account: immediately reveal @username setup form
          const emailPrefix = (user.email || 'estudiante').split('@')[0];
          setAuthUsername(cleanUsername(emailPrefix));
          setAuthDisplayName(user.displayName || emailPrefix);
          setAuthRole('Estudiante de Informática');
          setAuthError('');
          setCurrentUser(null);
          setNeedsProfileSetup(true);
          window.setTimeout(() => {
            document.getElementById('acceso-grupo')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }
      } finally {
        hydratingUidRef.current = null;
        setFirebaseAuthChecked(true);
      }
    },
    []
  );

  // Initialize Firebase Google Auth listener (individual personal accounts across ALL browsers & devices)
  useEffect(() => {
    let active = true;
    const unsubscribe = initAuth(
      async (user, token) => {
        if (!active) return;
        await hydrateGoogleSession(user, token);
      },
      () => {
        if (!active) return;
        hydratingUidRef.current = null;
        setFirebaseUid(null);
        setGoogleUserEmail(null);
        setGoogleAccessToken(null);
        setCurrentUser(null);
        setNeedsProfileSetup(false);
        setLiveInviteToast(null);
        setShowNotificationsPanel(false);
        seenInviteIdsRef.current.clear();
        setFirebaseAuthChecked(true);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateGoogleSession]);

  // Real-time Firestore subscriptions (Authoritative Cloud Source of Truth — instant sync across browsers)
  useEffect(() => {
    if (!firebaseUid) return;

    const unsubUsers = subscribeToDirectoryUsers((cloudUsers) => {
      setWorkspace((prev) => {
        const next: WorkspaceData = {
          ...prev,
          users: cloudUsers,
        };
        persistWorkspaceLocally(next);
        return next;
      });
    });

    const unsubProjects = subscribeToClassProjects(firebaseUid, (cloudProjects) => {
      setWorkspace((prev) => {
        const next: WorkspaceData = {
          ...prev,
          projects: cloudProjects,
        };
        persistWorkspaceLocally(next);
        return next;
      });
    });

    const unsubInvites = subscribeToUserInvitations(firebaseUid, (cloudInvites) => {
      setWorkspace((prev) => {
        const next: WorkspaceData = {
          ...prev,
          invitations: cloudInvites,
        };
        persistWorkspaceLocally(next);
        return next;
      });
    });

    const unsubNotifs = subscribeToInAppNotifications(firebaseUid, (items) => {
      setCloudNotifications(items);
    });

    return () => {
      unsubUsers();
      unsubProjects();
      unsubInvites();
      unsubNotifs();
    };
  }, [firebaseUid]);

  // Helper to prepend an event into the bounded 30-event project audit log
  const appendProjectActivity = useCallback(
    (
      ws: WorkspaceData,
      projectId: string,
      action: string,
      targetName: string,
      kind: ActivityActionKind
    ): ActivityLogItem[] => {
      const actor = currentUser?.displayName || currentUser?.username || 'Equipo';
      const entry: ActivityLogItem = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        projectId,
        actorUsername: actor,
        action,
        targetName,
        kind,
        createdAt: new Date().toISOString(),
      };
      const projectActs = [entry, ...ws.activities.filter((a) => a.projectId === projectId)].slice(
        0,
        30
      );
      const otherActs = ws.activities.filter((a) => a.projectId !== projectId);
      return [...projectActs, ...otherActs];
    },
    [currentUser]
  );

  // Persist workspace helper (LocalStorage + Instant 0-delay Firestore Project State & Public Showcase Sync)
  const saveWorkspace = useCallback(
    async (
      updated: WorkspaceData,
      syncedProjectId?: string,
      skipCloudStateSync = false
    ): Promise<boolean> => {
      const normalized = normalizeWorkspaceData(updated);
      workspaceRef.current = normalized;
      setWorkspace(normalized);
      persistWorkspaceLocally(normalized);

      if (!skipCloudStateSync) {
        const targetProjId = syncedProjectId || activeProjectIdRef.current || selectedProjectId;
        if (auth.currentUser?.emailVerified && targetProjId) {
          const targetProject = normalized.projects.find((p) => p.id === targetProjId);
          if (targetProject) {
            const pFolders = normalized.folders.filter((f) => f.projectId === targetProjId);
            const pDocs = normalized.documents.filter((d) => d.projectId === targetProjId);
            const pTasks = normalized.tasks.filter((t) => t.projectId === targetProjId);
            const pNotices = normalized.notices.filter((n) => n.projectId === targetProjId);
            const pMessages = normalized.messages.filter((m) => m.projectId === targetProjId);
            const pActivities = normalized.activities
              .filter((a) => a.projectId === targetProjId)
              .slice(0, 30);

            const payload = {
              folders: pFolders,
              documents: pDocs,
              tasks: pTasks,
              notices: pNotices,
              messages: pMessages,
              activities: pActivities,
            };

            let synced = await syncProjectWorkspaceStateToFirestore(targetProjId, payload);

            // Auto-heal membership race once if write failed (e.g. authorized teammate missing from memberUids)
            if (!synced && currentUser) {
              const joined = await joinProjectByIdInFirestore(targetProjId, currentUser.username);
              if (joined) {
                synced = await syncProjectWorkspaceStateToFirestore(targetProjId, payload);
              }
            }

            if (!synced) {
              showToast(
                'No se pudo sincronizar este cambio con la nube. Comprueba tu conexión e inténtalo de nuevo.'
              );
              return false;
            }

            // Keep public ?modo=profesor showcase silently up to date (zero PII, zero notices/chat)
            syncProjectShowcaseToFirestore(targetProject, pFolders, pDocs, pTasks).catch(() => {});
          }
        }
      }
      return true;
    },
    [selectedProjectId, currentUser, showToast]
  );

  // Check if user is the creator/owner of a project
  const isProjectOwner = useCallback(
    (project: ProjectItem | null): boolean => {
      if (!project || !currentUser) return false;
      if (firebaseUid && project.ownerId) {
        return project.ownerId === firebaseUid;
      }
      return project.ownerUsername.toLowerCase().trim() === currentUser.username.toLowerCase().trim();
    },
    [firebaseUid, currentUser]
  );

  // Check if user is an authorized member of a project
  // CRITICAL: When connected to Firebase, NEVER let stale local unlockedProjectIds override creator removal!
  const isUserMemberOfProject = useCallback(
    (project: ProjectItem | null, user: StudentAccount | null): boolean => {
      if (!project || !user) return false;
      if (firebaseUid && project.ownerId === firebaseUid) return true;
      if (firebaseUid && project.memberUids?.includes(firebaseUid)) return true;
      const uname = user.username.toLowerCase().trim();
      if (project.ownerUsername.toLowerCase().trim() === uname) return true;
      if (project.authorizedUsernames.some((u) => u.toLowerCase().trim() === uname)) return true;
      if (!firebaseUid && unlockedProjectIds.includes(project.id)) return true;
      return false;
    },
    [unlockedProjectIds, firebaseUid]
  );

  const isUserAuthorizedOnProject = useCallback(
    (project: ProjectItem | null, user: StudentAccount | null): boolean => {
      if (!project) return false;
      if (!project.hasPassword) return true;
      return isUserMemberOfProject(project, user);
    },
    [isUserMemberOfProject]
  );

  // Projects the current user belongs to ("Mis Proyectos")
  const myProjects = useMemo(() => {
    if (!workspace || !currentUser) return [];
    return workspace.projects.filter((p) => isUserMemberOfProject(p, currentUser));
  }, [workspace, currentUser, isUserMemberOfProject]);

  // Current selected project (from user's projects or unlocked project)
  const activeProject = useMemo(() => {
    if (!workspace || workspace.projects.length === 0) return null;
    const direct = workspace.projects.find((p) => p.id === selectedProjectId);
    if (direct && isUserMemberOfProject(direct, currentUser)) return direct;
    return myProjects[0] || null;
  }, [workspace, selectedProjectId, myProjects, currentUser, isUserMemberOfProject]);

  // Confirmed Firestore membership gate (ensures listeners attach/re-attach cleanly once memberUids is synced)
  const isConfirmedCloudMember = useMemo(() => {
    if (!firebaseUid || !activeProject) return false;
    return (
      activeProject.ownerId === firebaseUid ||
      (Array.isArray(activeProject.memberUids) && activeProject.memberUids.includes(firebaseUid))
    );
  }, [firebaseUid, activeProject]);

  // Automatic self-healing of memberUids: if user is authorized by username on activeProject
  // but their firebaseUid is missing from memberUids, repair it immediately so real-time listeners & writes work!
  const healedMemberProjectsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!firebaseUid || !currentUser || !activeProject) return;
    if (isConfirmedCloudMember) {
      healedMemberProjectsRef.current.delete(activeProject.id);
      return;
    }
    if (!isUserMemberOfProject(activeProject, currentUser)) return;
    const healKey = `${activeProject.id}:${firebaseUid}`;
    if (healedMemberProjectsRef.current.has(healKey)) return;
    healedMemberProjectsRef.current.add(healKey);

    void joinProjectByIdInFirestore(activeProject.id, currentUser.username).then((ok) => {
      if (!ok) {
        healedMemberProjectsRef.current.delete(healKey);
      }
    });
  }, [firebaseUid, currentUser, activeProject, isConfirmedCloudMember, isUserMemberOfProject]);

  // Real-time Kick Detection: if creator removes this user from the currently open project, revoke immediately
  useEffect(() => {
    if (!currentUser || !firebaseUid) return;
    if (activeProject) {
      lastViewedProjectRef.current = { id: activeProject.id, name: activeProject.name };
      return;
    }
    const prevViewed = lastViewedProjectRef.current;
    if (prevViewed) {
      const stillExists = workspace.projects.find((p) => p.id === prevViewed.id);
      if (stillExists && !isUserMemberOfProject(stillExists, currentUser)) {
        lastViewedProjectRef.current = null;
        setUnlockedProjectIds((prev) => prev.filter((id) => id !== stillExists.id));
        if (selectedProjectId === stillExists.id) {
          setSelectedProjectId('');
        }
        showToast(`Has sido eliminado del proyecto «${stillExists.name}» por su creador.`);
      }
    }
  }, [activeProject, workspace.projects, currentUser, firebaseUid, isUserMemberOfProject, selectedProjectId, showToast]);

  // Keep activeProjectIdRef always synchronized for instant Firestore writes
  useEffect(() => {
    activeProjectIdRef.current = activeProject?.id || '';
  }, [activeProject?.id]);

  // Subscribe to real-time shared Firestore state of activeProject (folders, files, tasks, notices)
  // CRITICAL: Replace arrays authoritatively so DELETIONS by teammates vanish in milliseconds!
  useEffect(() => {
    if (!firebaseUid || !activeProject?.id || !isConfirmedCloudMember) return;
    const pId = activeProject.id;
    const unsubState = subscribeToProjectWorkspaceState(pId, (cloudState) => {
      setWorkspace((prev) => {
        // Preserve large local binary dataUrls ONLY for documents that still exist in cloudState
        const localBlobById = new Map<string, string>();
        prev.documents
          .filter((d) => d.projectId === pId && d.fileDataUrl)
          .forEach((d) => localBlobById.set(d.id, d.fileDataUrl || ''));

        const syncedDocs: DocumentItem[] = cloudState.documents.map((docItem) => {
          const cachedBlob = localBlobById.get(docItem.id);
          if (!docItem.fileDataUrl && cachedBlob) {
            return { ...docItem, fileDataUrl: cachedBlob };
          }
          return docItem;
        });

        const next: WorkspaceData = {
          ...prev,
          folders: [...prev.folders.filter((f) => f.projectId !== pId), ...cloudState.folders],
          documents: [...prev.documents.filter((d) => d.projectId !== pId), ...syncedDocs],
          tasks: [...prev.tasks.filter((t) => t.projectId !== pId), ...cloudState.tasks],
          notices: [...prev.notices.filter((n) => n.projectId !== pId), ...cloudState.notices],
          messages: [...prev.messages.filter((m) => m.projectId !== pId), ...cloudState.messages],
          activities: [
            ...prev.activities.filter((a) => a.projectId !== pId),
            ...(Array.isArray(cloudState.activities) ? cloudState.activities.slice(0, 30) : []),
          ],
        };
        persistWorkspaceLocally(next);
        return next;
      });
    });

    // Dedicated real-time chat stream (/projects/{pId}/state/chat) — atomic & instant!
    const unsubChat = subscribeToProjectChat(pId, (cloudMessages) => {
      setLiveChatByProject((prev) => ({
        ...prev,
        [pId]: cloudMessages,
      }));
    });

    return () => {
      unsubState();
      unsubChat();
    };
  }, [firebaseUid, activeProject?.id, isConfirmedCloudMember]);

  // Pending & All Invitations for current logged-in user
  const myIncomingInvitations = useMemo(() => {
    if (!currentUser || !workspace?.invitations) return [];
    const uname = currentUser.username.toLowerCase().trim();
    return workspace.invitations
      .filter(
        (inv) =>
          inv.toUsername.toLowerCase().trim() === uname ||
          (firebaseUid && inv.toUid === firebaseUid)
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [workspace?.invitations, currentUser, firebaseUid]);

  const pendingInvitations = useMemo(
    () => myIncomingInvitations.filter((inv) => inv.status === 'pending'),
    [myIncomingInvitations]
  );

  // Trigger instant on-screen notification card whenever a new pending invitation arrives!
  useEffect(() => {
    if (!currentUser || pendingInvitations.length === 0) return;
    const nextUnseen = pendingInvitations.find((inv) => !seenInviteIdsRef.current.has(inv.id));
    if (nextUnseen) {
      seenInviteIdsRef.current.add(nextUnseen.id);
      setLiveInviteToast(nextUnseen);
    }
  }, [currentUser, pendingInvitations]);

  // Project-scoped entities
  const projectFolders = useMemo(
    () =>
      workspace && activeProject
        ? workspace.folders.filter((f) => f.projectId === activeProject.id)
        : [],
    [workspace, activeProject]
  );

  const projectDocuments = useMemo(
    () =>
      workspace && activeProject
        ? workspace.documents.filter((d) => d.projectId === activeProject.id)
        : [],
    [workspace, activeProject]
  );

  const projectTasks = useMemo(
    () =>
      workspace && activeProject
        ? workspace.tasks.filter((t) => t.projectId === activeProject.id)
        : [],
    [workspace, activeProject]
  );

  const projectNotices = useMemo(
    () =>
      workspace && activeProject
        ? workspace.notices.filter((n) => n.projectId === activeProject.id)
        : [],
    [workspace, activeProject]
  );

  const projectActivities = useMemo(
    () =>
      workspace && activeProject
        ? workspace.activities
            .filter((a) => a.projectId === activeProject.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 30)
        : [],
    [workspace, activeProject]
  );

  // Automatic client-side notifications when < 48 hours remain for a project or assigned task deadline
  const deadlineNotifications = useMemo<InAppNotificationItem[]>(() => {
    if (!currentUser || !workspace) return [];
    const nowMs = Date.now();
    const limitMs = 48 * 60 * 60 * 1000;
    const alerts: InAppNotificationItem[] = [];
    const unameLower = currentUser.username.toLowerCase().trim();

    for (const proj of myProjects) {
      if (proj.dueDate) {
        const dueMs = new Date(proj.dueDate).getTime();
        const diffMs = dueMs - nowMs;
        if (!Number.isNaN(dueMs) && diffMs > 0 && diffMs <= limitMs) {
          const hoursLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
          const id = `dl_proj_${proj.id}_${proj.dueDate.slice(0, 10)}`;
          alerts.push({
            id,
            toUid: firebaseUid || currentUser.id,
            toUsername: currentUser.username,
            fromUid: 'system',
            fromUsername: 'sistema',
            projectId: proj.id,
            projectName: proj.name,
            kind: 'deadline_48h',
            title: `Entrega próxima (quedan ${hoursLeft}h)`,
            message: `La entrega de «${proj.name}» vence en menos de 48 horas.`,
            targetSection: 'overview',
            read: readDeadlineIds.includes(id),
            createdAt: new Date(nowMs).toISOString(),
          });
        }
      }
    }

    for (const task of workspace.tasks) {
      if (task.status === 'completed' || !task.dueDate) continue;
      const taskAssigneeLow = task.assigneeUsername.toLowerCase().trim();
      const isMyTaskOrGroup =
        taskAssigneeLow === unameLower || taskAssigneeLow === 'all' || taskAssigneeLow === 'todos';
      if (!isMyTaskOrGroup) continue;
      const proj = myProjects.find((p) => p.id === task.projectId);
      if (!proj) continue;
      const dueMs = new Date(task.dueDate).getTime();
      const diffMs = dueMs - nowMs;
      if (!Number.isNaN(dueMs) && diffMs > 0 && diffMs <= limitMs) {
        const hoursLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
        const id = `dl_task_${task.id}_${task.dueDate.slice(0, 10)}`;
        alerts.push({
          id,
          toUid: firebaseUid || currentUser.id,
          toUsername: currentUser.username,
          fromUid: 'system',
          fromUsername: 'sistema',
          projectId: proj.id,
          projectName: proj.name,
          kind: 'deadline_48h',
          title: `Tarea vence en ${hoursLeft}h`,
          message: `Tu tarea «${task.title}» vence en menos de 48 horas.`,
          targetSection: 'tasks',
          read: readDeadlineIds.includes(id),
          createdAt: new Date(nowMs).toISOString(),
        });
      }
    }

    return alerts;
  }, [currentUser, workspace, myProjects, firebaseUid, readDeadlineIds]);

  const allActivityNotifications = useMemo<InAppNotificationItem[]>(() => {
    const map = new Map<string, InAppNotificationItem>();
    for (const n of deadlineNotifications) map.set(n.id, n);
    for (const n of cloudNotifications) map.set(n.id, n);
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [cloudNotifications, deadlineNotifications]);

  const totalUnreadNotificationsCount = useMemo(() => {
    const unreadActivity = allActivityNotifications.filter((n) => !n.read).length;
    return pendingInvitations.length + unreadActivity;
  }, [pendingInvitations.length, allActivityNotifications]);

  // Fetch public read-only Teacher Showcase when opening ?modo=profesor&proyecto=<id> without login
  useEffect(() => {
    if (!isTeacherMode || !teacherUrlProjectId) return;
    let cancelled = false;
    setIsLoadingPublicShowcase(true);
    setPublicShowcaseNotFound(false);

    getPublicProjectShowcaseFromFirestore(teacherUrlProjectId)
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setPublicShowcase(data);
          setPublicShowcaseNotFound(false);
        } else {
          setPublicShowcase(null);
          setPublicShowcaseNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPublicShowcase(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isTeacherMode, teacherUrlProjectId]);

  const handleEnterTeacherMode = useCallback(async () => {
    if (!activeProject) return;
    // Ensure public showcase is freshly synced before switching
    if (firebaseUid) {
      syncProjectShowcaseToFirestore(
        activeProject,
        projectFolders,
        projectDocuments,
        projectTasks
      ).catch(() => {});
    }
    setTeacherUrlProjectId(activeProject.id);
    setIsTeacherMode(true);
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}?modo=profesor&proyecto=${encodeURIComponent(
        activeProject.id
      )}`;
      window.history.pushState({}, '', nextUrl);
    }
  }, [activeProject, firebaseUid, projectFolders, projectDocuments, projectTasks]);

  const handleExitTeacherMode = useCallback(() => {
    setIsTeacherMode(false);
    setTeacherUrlProjectId('');
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', window.location.pathname || '/');
    }
  }, []);

  const handleCopyTeacherLink = useCallback(async () => {
    const targetId = activeProject?.id || teacherUrlProjectId;
    if (!targetId) return;
    if (activeProject && firebaseUid) {
      await syncProjectShowcaseToFirestore(
        activeProject,
        projectFolders,
        projectDocuments,
        projectTasks
      );
    }
    const shareUrl = `${window.location.origin}/?modo=profesor&proyecto=${encodeURIComponent(
      targetId
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedTeacherLink(true);
    showToast('Enlace directo ?modo=profesor copiado al portapapeles.');
    window.setTimeout(() => setCopiedTeacherLink(false), 2600);
  }, [
    activeProject,
    teacherUrlProjectId,
    firebaseUid,
    projectFolders,
    projectDocuments,
    projectTasks,
    showToast,
  ]);

  const handleUpdateProjectGithubUrl = useCallback(
    async (nextUrl: string) => {
      if (!activeProject || !workspace) return;
      const cleaned = nextUrl.trim();
      const updatedProj: ProjectItem = {
        ...activeProject,
        githubUrl: cleaned,
        updatedAt: new Date().toISOString(),
      };
      if (firebaseUid) {
        await updateProjectGithubUrlInFirestore(activeProject.id, cleaned);
        syncProjectShowcaseToFirestore(
          updatedProj,
          projectFolders,
          projectDocuments,
          projectTasks
        ).catch(() => {});
      }
      const nextWs: WorkspaceData = {
        ...workspace,
        projects: workspace.projects.map((p) => (p.id === activeProject.id ? updatedProj : p)),
      };
      await saveWorkspace(nextWs, undefined, true);
      showToast(
        cleaned
          ? 'Repositorio público de GitHub vinculado al proyecto.'
          : 'Enlace de GitHub eliminado del proyecto.'
      );
    },
    [
      activeProject,
      workspace,
      firebaseUid,
      projectFolders,
      projectDocuments,
      projectTasks,
      saveWorkspace,
      showToast,
    ]
  );

  const handleClickActivityNotification = useCallback(
    async (item: InAppNotificationItem) => {
      if (!item.read) {
        if (item.kind === 'deadline_48h') {
          setReadDeadlineIds((prev) => {
            const next = prev.includes(item.id) ? prev : [...prev, item.id];
            try {
              localStorage.setItem('chikihub_read_deadlines_v1', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        } else if (firebaseUid) {
          setCloudNotifications((prev) =>
            prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
          );
          markInAppNotificationReadInFirestore(item.id).catch(() => {});
        }
      }
      if (item.projectId) {
        setSelectedProjectId(item.projectId);
      }
      setActiveSection(item.targetSection);
    },
    [firebaseUid]
  );

  const handleMarkAllNotificationsRead = useCallback(async () => {
    const dlIds = deadlineNotifications.map((n) => n.id);
    if (dlIds.length > 0) {
      setReadDeadlineIds((prev) => {
        const next = Array.from(new Set([...prev, ...dlIds]));
        try {
          localStorage.setItem('chikihub_read_deadlines_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    const unreadCloud = cloudNotifications.filter((n) => !n.read);
    if (unreadCloud.length > 0 && firebaseUid) {
      setCloudNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      await Promise.all(unreadCloud.map((n) => markInAppNotificationReadInFirestore(n.id)));
    }
    showToast('Todas las notificaciones marcadas como leídas.');
  }, [deadlineNotifications, cloudNotifications, firebaseUid, showToast]);

  // Merge live real-time chat doc messages + any legacy messages from state/main, sorted chronologically
  const projectMessages = useMemo(() => {
    if (!activeProject) return [];
    const byId = new Map<string, ChatMessageItem>();
    const legacy = workspace ? workspace.messages.filter((m) => m.projectId === activeProject.id) : [];
    const live = liveChatByProject[activeProject.id] || [];
    for (const m of legacy) byId.set(m.id, m);
    for (const m of live) byId.set(m.id, m);
    return Array.from(byId.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [workspace, activeProject, liveChatByProject]);

  // Auto-scroll chat to bottom whenever new messages arrive live
  useEffect(() => {
    if (activeSection === 'assistant' && commMode === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [projectMessages.length, activeSection, commMode]);

  // Free Tier Quota Calculation
  const projectStorageBytes = useMemo(() => {
    return projectDocuments.reduce((acc, doc) => acc + (doc.sizeBytes || 0), 0);
  }, [projectDocuments]);

  const projectStoragePct = useMemo(() => {
    return Math.min(100, Math.round((projectStorageBytes / MAX_PROJECT_STORAGE_BYTES) * 100));
  }, [projectStorageBytes]);

  // Breadcrumb trail for currentFolderId
  const folderBreadcrumbs = useMemo(() => {
    const trail: { id: string; name: string }[] = [{ id: 'root', name: 'Raíz del Proyecto' }];
    if (currentFolderId === 'root') return trail;

    const buildPath = (folderId: string): { id: string; name: string }[] => {
      const folder = projectFolders.find((f) => f.id === folderId);
      if (!folder) return [];
      if (folder.parentId && folder.parentId !== 'root') {
        return [...buildPath(folder.parentId), { id: folder.id, name: folder.name }];
      }
      return [{ id: folder.id, name: folder.name }];
    };

    return [...trail, ...buildPath(currentFolderId)];
  }, [currentFolderId, projectFolders]);

  const visibleSubfolders = useMemo(
    () => projectFolders.filter((f) => f.parentId === currentFolderId),
    [projectFolders, currentFolderId]
  );

  const visibleDocuments = useMemo(
    () => projectDocuments.filter((d) => d.folderId === currentFolderId),
    [projectDocuments, currentFolderId]
  );

  // Replicate entire Project Folder Hierarchy in Google Drive
  const ensureProjectDriveHierarchy = useCallback(
    async (
      project: ProjectItem,
      foldersSnapshot?: FolderItem[]
    ): Promise<{ rootDriveId: string; folderMap: Record<string, string> }> => {
      if (!googleAccessToken || !workspace) {
        throw new Error('Conecta primero tu cuenta de Google.');
      }

      let rootDriveId = project.driveFolderId;
      let updatedProjects = [...workspace.projects];
      let updatedFolders = foldersSnapshot ? [...foldersSnapshot] : [...workspace.folders];

      if (!rootDriveId) {
        rootDriveId = await createDriveFolder(
          `[ChikiHub] ${project.name}`,
          null,
          googleAccessToken
        );
        const updatedProj: ProjectItem = {
          ...project,
          driveFolderId: rootDriveId,
          updatedAt: new Date().toISOString(),
        };
        updatedProjects = updatedProjects.map((p) => (p.id === project.id ? updatedProj : p));
        await syncProjectToFirestore(updatedProj, false);
      }

      const folderMap: Record<string, string> = { root: rootDriveId };
      const pFolders = updatedFolders.filter((f) => f.projectId === project.id);

      const ensureFolderDriveId = async (folder: FolderItem): Promise<string> => {
        if (folder.driveFolderId) {
          folderMap[folder.id] = folder.driveFolderId;
          return folder.driveFolderId;
        }
        let parentDriveId = rootDriveId;
        if (folder.parentId !== 'root') {
          const parentFolder = pFolders.find((pf) => pf.id === folder.parentId);
          if (parentFolder) {
            parentDriveId = await ensureFolderDriveId(parentFolder);
          }
        }
        const createdId = await createDriveFolder(folder.name, parentDriveId, googleAccessToken);
        folderMap[folder.id] = createdId;
        updatedFolders = updatedFolders.map((f) =>
          f.id === folder.id ? { ...f, driveFolderId: createdId } : f
        );
        return createdId;
      };

      for (const f of pFolders) {
        await ensureFolderDriveId(f);
      }

      return { rootDriveId, folderMap };
    },
    [googleAccessToken, workspace]
  );

  // Show first-time Google Sign-In prompt modal right after entering workspace
  const maybeShowFirstTimeGooglePrompt = useCallback(
    (username: string) => {
      if (googleUserEmail) return;
      const seenKey = `chikihub_google_welcome_seen_${username}`;
      if (localStorage.getItem(seenKey) !== 'true') {
        localStorage.setItem(seenKey, 'true');
        setGooglePromptModal({
          isOpen: true,
          isFirstTime: true,
          title: 'Conecta tu cuenta de Google para empezar',
          description:
            'Para subir archivos sincronizados con Google Drive, convertir documentos de Office automáticamente a Google Docs/Sheets/Slides y exportar la última versión editada, te recomendamos iniciar sesión con tu cuenta de Google ahora.',
        });
      }
    },
    [googleUserEmail]
  );

  // Connect Google Account handler
  const handleGoogleConnect = async () => {
    setIsGoogleLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUserEmail(result.user.email || 'Conectado');
        setGoogleAccessToken(result.accessToken);
        setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
        showToast('Google Drive y Google Docs conectados correctamente.');
      }
    } catch {
      showToast('No se pudo completar el inicio de sesión con Google.');
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  // Trigger file/folder upload with clear Google Sign-In card if not connected
  const handleTriggerUpload = (mode: 'files' | 'folder') => {
    const openPicker = () => {
      if (mode === 'folder') {
        folderInputRef.current?.click();
      } else {
        fileInputRef.current?.click();
      }
    };

    if (!googleAccessToken) {
      setGooglePromptModal({
        isOpen: true,
        title: 'Inicia sesión con Google para sincronizar con Drive',
        description:
          mode === 'folder'
            ? 'Para subir carpetas completas sincronizadas con Google Drive y abrir sus documentos en Google Docs/Sheets/Slides, primero inicia sesión con Google.'
            : 'Para subir archivos sincronizados con Google Drive y abrir documentos Office en Google Docs/Sheets/Slides, primero inicia sesión con Google.',
        continueLocalLabel:
          mode === 'folder'
            ? 'Subir carpeta solo en local (sin Google Drive)'
            : 'Subir archivos solo en local (sin Google Drive)',
        onContinueLocal: () => {
          setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
          openPicker();
        },
      });
      return;
    }

    openPicker();
  };

  // Open Create File (Google Link) Modal
  const openCreateGoogleFileModal = () => {
    if (!activeProject) return;
    setNewGoogleFileName('');
    setNewGoogleFileUrl('');
    setNewGoogleFileKind('docs');
    setNewGoogleFileNotes('');
    setNewGoogleFileAssignee(
      currentUser?.username || activeProject.authorizedUsernames[0] || ''
    );
    setNewGoogleFileError('');
    setShowCreateGoogleFileModal(true);
  };

  // Auto-detect Google Docs / Sheets / Slides type when pasting share URL
  const handleGoogleFileUrlChange = (url: string) => {
    setNewGoogleFileUrl(url);
    setNewGoogleFileError('');
    const lower = url.toLowerCase();
    if (lower.includes('/spreadsheets/')) {
      setNewGoogleFileKind('sheets');
    } else if (lower.includes('/presentation/')) {
      setNewGoogleFileKind('slides');
    } else if (lower.includes('/document/')) {
      setNewGoogleFileKind('docs');
    }
  };

  // Create a project file directly linked to a shared Google Docs / Sheets / Slides URL
  const handleCreateGoogleLinkedFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !activeProject) return;
    setNewGoogleFileError('');

    const rawTitle = newGoogleFileName.trim();
    const rawUrl = newGoogleFileUrl.trim();
    if (!rawTitle) {
      setNewGoogleFileError('Escribe un nombre para el archivo.');
      return;
    }
    if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) {
      setNewGoogleFileError(
        'Pega el enlace completo de compartir de Google Docs, Sheets o Slides (debe empezar por https://).'
      );
      return;
    }

    const extMap = {
      docs: {
        ext: 'docx',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        label: 'Google Docs',
      },
      sheets: {
        ext: 'xlsx',
        mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        label: 'Google Sheets',
      },
      slides: {
        ext: 'pptx',
        mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        label: 'Google Slides',
      },
    } as const;

    const chosen = extMap[newGoogleFileKind];
    const hasKnownExt = /\.(docx|doc|odt|xlsx|xls|ods|csv|pptx|ppt|odp)$/i.test(rawTitle);
    const finalTitle = hasKnownExt ? rawTitle : `${rawTitle}.${chosen.ext}`;
    const parsedId = parseGoogleDocId(rawUrl);
    const normalizedUrl = normalizeGoogleShareUrl(rawUrl, newGoogleFileKind);
    const nowIso = new Date().toISOString();

    const newDoc: DocumentItem = {
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: activeProject.id,
      ownerId: currentUser?.id || 'usr_member',
      folderId: currentFolderId,
      title: finalTitle,
      extension: getFileExtension(finalTitle) || chosen.ext,
      mimeType: chosen.mime,
      sizeBytes: 24576,
      content:
        newGoogleFileNotes.trim() ||
        `Documento compartido de ${chosen.label} vinculado al proyecto "${activeProject.name}".`,
      googleDocId: parsedId,
      googleDocUrl: normalizedUrl,
      assigneeUsername: newGoogleFileAssignee || currentUser?.username || 'grupo',
      assignedUsernames: [newGoogleFileAssignee || currentUser?.username || 'grupo'],
      status: 'draft',
      lastModifiedBy: currentUser?.username || 'grupo',
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      documents: [newDoc, ...latestWs.documents],
      activities: appendProjectActivity(
        latestWs,
        activeProject.id,
        'enlazó Google Docs',
        newDoc.title,
        'google_link'
      ),
    };

    await saveWorkspace(updatedWorkspace, activeProject.id);
    syncDocumentToFirestore(newDoc).catch(() => {});
    setShowCreateGoogleFileModal(false);

    // Automatically try to unlock "Anyone with the link" if we have Drive token, or detect if the pasted URL is private
    let autoUnlocked = false;
    if (googleAccessToken && parsedId) {
      autoUnlocked = await makeDriveFileSharedWithLink(parsedId, googleAccessToken, 'writer');
    }
    const privacyCheck = await detectGoogleUrlPrivacyStatus(rawUrl, parsedId, googleAccessToken);

    if (!autoUnlocked && privacyCheck.isPrivate) {
      const helperUrl = buildGoogleSharingHelperUrl(parsedId, newGoogleFileKind, normalizedUrl);
      setPrivateDriveAlert({
        docId: newDoc.id,
        docTitle: newDoc.title,
        googleDocId: parsedId,
        helperUrl,
        docItem: newDoc,
      });
      showToast(
        `Aviso: El enlace de "${newDoc.title}" parece privado. Cámbialo a "Cualquier persona con el enlace" para que el grupo pueda entrar.`
      );
    } else {
      showToast(`Archivo "${newDoc.title}" creado y vinculado a ${chosen.label}.`);
    }
  };

  // Primary Personal Account Sign-In with Google (Social-Network Style, Instant Transition, Zero Refresh)
  const handleGoogleAccountSignIn = async () => {
    setIsGoogleLoggingIn(true);
    setAuthError('');
    try {
      const { user } = await signInWithGoogleAccount();
      // Immediately hydrate profile & transition to workspace OR first-time @username setup
      await hydrateGoogleSession(user, null);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code.includes('desktop-browser-cancelled')) {
        setAuthError(
          err?.message || 'Se cancelo o agoto la espera del inicio de sesion en el navegador.'
        );
      } else if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
        setAuthError('Has cerrado la ventana de Google antes de completar el inicio de sesión.');
      } else if (code.includes('popup-blocked')) {
        setAuthError(
          'Tu navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.'
        );
      } else if (code.includes('unauthorized-domain')) {
        setAuthError(
          'Este dominio todavía no está autorizado en Firebase Auth. Añádelo en Authentication > Settings > Authorized domains.'
        );
      } else if (code.includes('network-request-failed')) {
        setAuthError('Error de red al conectar con Google. Comprueba tu conexión a internet.');
      } else {
        setAuthError(
          'No se pudo iniciar sesión con Google. Inténtalo de nuevo o comprueba los permisos del navegador.'
        );
      }
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  // First-Time Profile Completion (Saves unique @username + DisplayName + Role into Firestore /users/{uid})
  const handleCompleteCloudProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUid) return;
    setAuthError('');

    const sanitizedUsername = authUsername.toLowerCase().trim().replace(/[^a-z0-9_.-]/g, '');
    if (sanitizedUsername.length < 2) {
      setAuthError('El nombre de usuario debe tener al menos 2 letras o números.');
      return;
    }

    const takenByOther = workspace.users.some(
      (u) =>
        u.username.toLowerCase() === sanitizedUsername &&
        u.firebaseUid !== firebaseUid
    );
    if (takenByOther) {
      setAuthError(`El usuario @${sanitizedUsername} ya está en uso por otro compañero. Elige otro.`);
      return;
    }

    setIsSavingProfile(true);
    try {
      const newProfile: StudentAccount = {
        id: `fb_${firebaseUid}`,
        firebaseUid,
        username: sanitizedUsername,
        displayName: authDisplayName.trim() || sanitizedUsername,
        passwordHash: '',
        role: authRole.trim() || 'Estudiante de Informática',
        createdAt: new Date().toISOString(),
      };

      const saved = await syncUserProfileToFirestore(newProfile);
      if (!saved) {
        setAuthError('No se pudo guardar tu perfil en la nube. Inténtalo de nuevo.');
        return;
      }

      setCurrentUser(newProfile);
      setNeedsProfileSetup(false);
      localStorage.setItem('chikihub_logged_user', newProfile.username);
      setWorkspace((prev) => {
        const next = { ...prev, users: mergeUsersByUsername(prev.users, [newProfile]) };
        persistWorkspaceLocally(next);
        return next;
      });
      showToast(`¡Bienvenido @${newProfile.username}! Tu cuenta ya está sincronizada en tiempo real.`);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogoutStudent = async () => {
    localStorage.removeItem('chikihub_logged_user');
    setCurrentUser(null);
    setNeedsProfileSetup(false);
    setLiveInviteToast(null);
    setShowNotificationsPanel(false);
    seenInviteIdsRef.current.clear();
    try {
      await logoutGoogle();
    } catch {
      // ignore
    }
  };

  // Join a project permanently in Firestore (NEVER overwrites project state/main!)
  const addCurrentUserToProject = async (project: ProjectItem) => {
    if (!currentUser || !workspace) return;
    if (firebaseUid) {
      const ok = await joinProjectInFirestore(project, currentUser.username);
      if (!ok) {
        showToast('No se pudo unir al proyecto en la nube. Inténtalo de nuevo.');
        return;
      }
    }
    const uname = currentUser.username.toLowerCase().trim();
    const updatedAuthUsers = Array.from(
      new Set([...project.authorizedUsernames.map((u) => u.toLowerCase().trim()), uname])
    );
    const updatedMemberUids = Array.from(
      new Set([...(project.memberUids || []), ...(firebaseUid ? [firebaseUid] : [])])
    );
    const updatedProj: ProjectItem = {
      ...project,
      authorizedUsernames: updatedAuthUsers,
      memberUids: updatedMemberUids,
      updatedAt: new Date().toISOString(),
    };
    const updatedWorkspace: WorkspaceData = {
      ...workspace,
      projects: workspace.projects.map((p) => (p.id === project.id ? updatedProj : p)),
    };
    // skipCloudStateSync = true so we NEVER overwrite existing files/folders/tasks with empty arrays!
    await saveWorkspace(updatedWorkspace, undefined, true);
    setUnlockedProjectIds((prev) => (prev.includes(project.id) ? prev : [...prev, project.id]));
    setSelectedProjectId(project.id);
    setCurrentFolderId('root');
    setActiveSection('overview');
  };

  // Select a project or join from Explorar Proyectos
  const handleSelectProject = async (project: ProjectItem) => {
    if (isUserMemberOfProject(project, currentUser)) {
      setSelectedProjectId(project.id);
      setCurrentFolderId('root');
      setActiveSection('overview');
    } else if (!project.hasPassword) {
      await addCurrentUserToProject(project);
      showToast(`Te has unido al proyecto abierto «${project.name}».`);
    } else {
      setPasswordPromptProject(project);
      setProjectPasswordInput('');
      setProjectPasswordError('');
    }
  };

  const handleUnlockProjectWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordPromptProject) return;
    if (projectPasswordInput.trim() === passwordPromptProject.passwordHash) {
      const target = passwordPromptProject;
      setPasswordPromptProject(null);
      await addCurrentUserToProject(target);
      showToast(`Te has unido a «${target.name}» con contraseña.`);
    } else {
      setProjectPasswordError('Contraseña del proyecto incorrecta.');
    }
  };

  // Accept or Decline a Project Invitation Notification (Real-Time Firestore)
  const handleRespondInvitation = async (
    invitation: ProjectInvitation,
    decision: 'accepted' | 'declined'
  ) => {
    if (!workspace || !currentUser) return;
    const targetProject = workspace.projects.find((p) => p.id === invitation.projectId);

    if (firebaseUid) {
      await respondToInvitationInFirestore(invitation.id, decision);
      if (decision === 'accepted') {
        await joinProjectByIdInFirestore(invitation.projectId, currentUser.username);
      }
    }

    const nowIso = new Date().toISOString();
    const updatedInvitations = workspace.invitations.map((inv) =>
      inv.id === invitation.id ? { ...inv, status: decision, updatedAt: nowIso } : inv
    );

    let updatedProjects = workspace.projects;
    if (decision === 'accepted' && targetProject) {
      const uname = currentUser.username.toLowerCase().trim();
      const updatedProj: ProjectItem = {
        ...targetProject,
        authorizedUsernames: Array.from(
          new Set([...targetProject.authorizedUsernames.map((u) => u.toLowerCase()), uname])
        ),
        memberUids: Array.from(
          new Set([...(targetProject.memberUids || []), ...(firebaseUid ? [firebaseUid] : [])])
        ),
        updatedAt: nowIso,
      };
      updatedProjects = workspace.projects.map((p) =>
        p.id === targetProject.id ? updatedProj : p
      );
      setUnlockedProjectIds((prev) =>
        prev.includes(targetProject.id) ? prev : [...prev, targetProject.id]
      );
      setSelectedProjectId(targetProject.id);
      setCurrentFolderId('root');
      setActiveSection('overview');
    }

    const updatedWorkspace: WorkspaceData = {
      ...workspace,
      projects: updatedProjects,
      invitations: updatedInvitations,
    };

    // skipCloudStateSync = true so accepting an invite NEVER wipes project files in Firestore!
    await saveWorkspace(updatedWorkspace, undefined, true);
    setLiveInviteToast((prev) => (prev?.id === invitation.id ? null : prev));
    if (decision === 'accepted') {
      showToast(`¡Invitación aceptada! Ya formas parte de «${invitation.projectName}».`);
    } else {
      showToast(`Has rechazado la invitación a «${invitation.projectName}».`);
    }
  };

  // Create or Update Project (Enforcing MAX_ACTIVE_PROJECTS = 5 for user's owned projects)
  const openCreateProjectModal = () => {
    const ownedCount = currentUser
      ? workspace.projects.filter(
          (p) => p.ownerUsername.toLowerCase() === currentUser.username.toLowerCase()
        ).length
      : workspace.projects.length;

    if (ownedCount >= MAX_ACTIVE_PROJECTS) {
      showToast(
        `Límite gratuito alcanzado (${MAX_ACTIVE_PROJECTS}/${MAX_ACTIVE_PROJECTS} proyectos propios). Elimina uno antiguo para crear otro.`
      );
      return;
    }
    setEditingProject(null);
    setProjName('');
    setProjSubject('');
    setProjDesc('');
    setProjDueDate('2026-12-15');
    setProjGithubUrl('');
    setProjHasPassword(true);
    setProjPassword('1234');
    setSelectedInviteUsers([]);
    setShowProjectModal(true);
  };

  const openEditProjectModal = () => {
    if (!activeProject) return;
    setEditingProject(activeProject);
    setProjName(activeProject.name);
    setProjSubject(activeProject.subject);
    setProjDesc(activeProject.description);
    setProjDueDate(activeProject.dueDate.slice(0, 10));
    setProjGithubUrl(activeProject.githubUrl || '');
    setProjHasPassword(activeProject.hasPassword);
    setProjPassword(activeProject.passwordHash);
    setSelectedInviteUsers([]);
    setShowProjectModal(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !projName.trim() || !currentUser) return;

    const nowIso = new Date().toISOString();
    let savedProject: ProjectItem;
    let nextProjects: ProjectItem[];

    if (editingProject) {
      savedProject = {
        ...editingProject,
        name: projName.trim(),
        subject: projSubject.trim() || 'Informática',
        description: projDesc.trim(),
        hasPassword: projHasPassword,
        passwordHash: projHasPassword ? projPassword.trim() || '1234' : '',
        visibility: editingProject.visibility || 'class',
        dueDate: new Date(projDueDate || '2026-12-15').toISOString(),
        githubUrl: projGithubUrl.trim(),
        updatedAt: nowIso,
      };
      nextProjects = workspace.projects.map((p) => (p.id === editingProject.id ? savedProject : p));
    } else {
      let driveFolderId = '';
      if (googleAccessToken) {
        try {
          driveFolderId = await createDriveFolder(
            `[ChikiHub] ${projName.trim()}`,
            null,
            googleAccessToken
          );
        } catch (err) {
          console.warn('Could not auto-create project Drive folder:', err);
        }
      }

      savedProject = {
        id: `proj_${Date.now()}`,
        name: projName.trim(),
        subject: projSubject.trim() || 'Informática',
        description: projDesc.trim(),
        ownerId: firebaseUid || currentUser.id,
        ownerUsername: currentUser.username,
        hasPassword: projHasPassword,
        passwordHash: projHasPassword ? projPassword.trim() || '1234' : '',
        authorizedUsernames: [currentUser.username.toLowerCase()],
        memberUids: firebaseUid ? [firebaseUid] : [],
        visibility: 'class',
        dueDate: new Date(projDueDate || '2026-12-15').toISOString(),
        driveFolderId,
        githubUrl: projGithubUrl.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      nextProjects = [savedProject, ...workspace.projects];
    }

    // Build real ProjectInvitation notifications for every selected registered classmate
    const createdInvitations: ProjectInvitation[] = [];
    for (const invitedUser of selectedInviteUsers) {
      const targetUname = invitedUser.username.toLowerCase().trim();
      const alreadyPending = workspace.invitations.some(
        (inv) =>
          inv.projectId === savedProject.id &&
          inv.toUsername.toLowerCase() === targetUname &&
          inv.status === 'pending'
      );
      if (alreadyPending) continue;
      createdInvitations.push({
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        projectId: savedProject.id,
        projectName: savedProject.name,
        projectSubject: savedProject.subject,
        fromUid: firebaseUid || currentUser.id,
        fromUsername: currentUser.username,
        toUid: invitedUser.firebaseUid || invitedUser.id,
        toUsername: targetUname,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    // 1. FIRST sync project doc to Firestore so rules allow state/main + invitations!
    const projectSynced = await syncProjectToFirestore(savedProject, !editingProject);
    if (firebaseUid && !projectSynced) {
      showToast('Error al guardar el proyecto en la nube. Inténtalo de nuevo.');
      return;
    }

    // 2. If brand-new project, initialize BOTH real-time shared state/main + state/chat + public showcase immediately
    if (!editingProject && firebaseUid) {
      await Promise.all([
        syncProjectWorkspaceStateToFirestore(savedProject.id, {
          folders: [],
          documents: [],
          tasks: [],
          notices: [],
          messages: [],
          activities: [],
        }),
        initProjectChatStateInFirestore(savedProject.id),
      ]);
      syncProjectShowcaseToFirestore(savedProject, [], [], []).catch(() => {});
    } else if (editingProject && firebaseUid) {
      syncProjectShowcaseToFirestore(
        savedProject,
        workspace.folders.filter((f) => f.projectId === savedProject.id),
        workspace.documents.filter((d) => d.projectId === savedProject.id),
        workspace.tasks.filter((t) => t.projectId === savedProject.id)
      ).catch(() => {});
    }

    // 3. Send invitations to Firestore AFTER project doc exists in Firestore
    for (const inv of createdInvitations) {
      await createProjectInvitationInFirestore(inv);
    }

    // 4. Update local state immediately (skip overwriting state/main)
    const updatedWorkspace: WorkspaceData = {
      ...workspace,
      projects: nextProjects,
      invitations: [...createdInvitations, ...workspace.invitations],
    };
    await saveWorkspace(updatedWorkspace, undefined, true);

    if (!editingProject) {
      setSelectedProjectId(savedProject.id);
      setCurrentFolderId('root');
    }

    if (createdInvitations.length > 0) {
      const names = createdInvitations.map((i) => `@${i.toUsername}`).join(', ');
      showToast(
        `${editingProject ? 'Proyecto guardado' : `Proyecto «${savedProject.name}» creado`} · Invitación enviada en tiempo real a ${names}.`
      );
    } else {
      showToast(
        editingProject
          ? `Proyecto «${savedProject.name}» actualizado y sincronizado.`
          : `Proyecto «${savedProject.name}» creado y publicado en tiempo real.`
      );
    }
    setSelectedInviteUsers([]);
    setShowProjectModal(false);
  };

  const handleRemoveProjectMember = (project: ProjectItem, targetUsername: string) => {
    if (!workspace || !isProjectOwner(project)) return;
    const targetLower = targetUsername.toLowerCase().trim();
    if (targetLower === project.ownerUsername.toLowerCase().trim()) return;

    setConfirmDialog({
      isOpen: true,
      title: `¿Expulsar a @${targetUsername} de «${project.name}»?`,
      description:
        'Perderá acceso de inmediato a las carpetas, archivos, tareas, avisos y chat en tiempo real de este proyecto.',
      confirmLabel: 'Expulsar del proyecto',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        const matchedAccount = workspace.users.find(
          (u) => u.username.toLowerCase().trim() === targetLower
        );
        const removed = await removeMemberFromProjectInFirestore(
          project,
          targetUsername,
          matchedAccount?.firebaseUid
        );
        if (firebaseUid && !removed) {
          showToast(`No se pudo expulsar a @${targetUsername} en la nube.`);
          return;
        }

        const nextUsernames = project.authorizedUsernames.filter(
          (u) =>
            u.toLowerCase().trim() !== targetLower ||
            u.toLowerCase().trim() === project.ownerUsername.toLowerCase().trim()
        );
        const nextMemberUids = (project.memberUids || []).filter(
          (uid) =>
            uid === project.ownerId ||
            (matchedAccount?.firebaseUid ? uid !== matchedAccount.firebaseUid : true)
        );
        const updatedProj: ProjectItem = {
          ...project,
          authorizedUsernames: nextUsernames,
          memberUids: nextMemberUids,
          updatedAt: new Date().toISOString(),
        };
        const updatedWorkspace: WorkspaceData = {
          ...workspace,
          projects: workspace.projects.map((p) => (p.id === project.id ? updatedProj : p)),
        };
        setEditingProject((prev) => (prev?.id === project.id ? updatedProj : prev));
        await saveWorkspace(updatedWorkspace, undefined, true);
        showToast(`@${targetUsername} ha sido eliminado de «${project.name}» al instante.`);
      },
    });
  };

  const handleDeleteProject = (proj: ProjectItem) => {
    if (!workspace) return;
    setConfirmDialog({
      isOpen: true,
      title: `¿Eliminar el proyecto "${proj.name}"?`,
      description:
        'Se eliminarán sus carpetas, archivos y tareas en tiempo real para todo el equipo, liberando un hueco de los 5 proyectos activos gratuitos.',
      confirmLabel: 'Eliminar proyecto',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        await deleteProjectFromFirestore(proj.id);
        const remainingProjects = workspace.projects.filter((p) => p.id !== proj.id);
        const updatedWorkspace: WorkspaceData = {
          ...workspace,
          projects: remainingProjects,
          folders: workspace.folders.filter((f) => f.projectId !== proj.id),
          documents: workspace.documents.filter((d) => d.projectId !== proj.id),
          tasks: workspace.tasks.filter((t) => t.projectId !== proj.id),
          notices: workspace.notices.filter((n) => n.projectId !== proj.id),
          messages: workspace.messages.filter((m) => m.projectId !== proj.id),
          invitations: workspace.invitations.filter((inv) => inv.projectId !== proj.id),
        };
        await saveWorkspace(updatedWorkspace, undefined, true);
        if (selectedProjectId === proj.id) {
          const nextOwned = remainingProjects.find((p) => isUserMemberOfProject(p, currentUser));
          setSelectedProjectId(nextOwned?.id || '');
          setCurrentFolderId('root');
        }
        showToast(`Proyecto "${proj.name}" eliminado en tiempo real.`);
      },
    });
  };

  // Create Folder / Subfolder
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !activeProject || !newFolderName.trim()) return;

    let createdDriveFolderId = '';
    if (googleAccessToken) {
      try {
        setIsSyncingDrive(true);
        const { folderMap } = await ensureProjectDriveHierarchy(activeProject);
        const parentDriveId = folderMap[currentFolderId] || folderMap.root || null;
        createdDriveFolderId = await createDriveFolder(
          newFolderName.trim(),
          parentDriveId,
          googleAccessToken
        );
      } catch (err) {
        console.warn('Drive folder creation warning:', err);
      } finally {
        setIsSyncingDrive(false);
      }
    }

    const nowIso = new Date().toISOString();
    const newFolder: FolderItem = {
      id: `fld_${Date.now()}`,
      projectId: activeProject.id,
      ownerId: currentUser?.id || 'usr_chiki',
      parentId: currentFolderId,
      name: newFolderName.trim(),
      driveFolderId: createdDriveFolderId,
      createdBy: currentUser?.username || 'chiki',
      createdAt: nowIso,
    };

    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      folders: [...latestWs.folders, newFolder],
    };

    const synced = await saveWorkspace(updatedWorkspace, activeProject.id);
    syncFolderToFirestore(newFolder).catch(() => {});
    setNewFolderName('');
    setShowFolderModal(false);
    if (synced) {
      showToast(`Carpeta "${newFolder.name}" creada y sincronizada.`);
    }
  };

  // Upload ANY Files or Complete Folders (with nested subfolders)
  const processUploadedFileList = async (fileList: FileList | null, isFolderUpload: boolean) => {
    if (!fileList || fileList.length === 0 || !workspace || !activeProject) return;

    const filesArray = Array.from(fileList);
    const incomingTotalBytes = filesArray.reduce((sum, f) => sum + f.size, 0);

    const oversizedFile = filesArray.find((f) => f.size > MAX_SINGLE_FILE_BYTES);
    if (oversizedFile) {
      showToast(
        `El archivo "${oversizedFile.name}" (${formatBytes(oversizedFile.size)}) supera el límite gratuito por archivo de ${formatBytes(MAX_SINGLE_FILE_BYTES)}.`
      );
      return;
    }

    if (projectStorageBytes + incomingTotalBytes > MAX_PROJECT_STORAGE_BYTES) {
      showToast(
        `Espacio insuficiente en la cuota gratuita (${formatBytes(projectStorageBytes)} / ${formatBytes(MAX_PROJECT_STORAGE_BYTES)}). Extrae y elimina archivos antiguos.`
      );
      return;
    }

    setIsSyncingDrive(true);
    try {
      const nowIso = new Date().toISOString();
      const updatedFolders: FolderItem[] = [...workspace.folders];
      const newDocuments: DocumentItem[] = [];

      const pathFolderIdMap: Record<string, string> = { '': currentFolderId };

      const getOrCreateNestedFolderId = (relativeDirPath: string): string => {
        if (!relativeDirPath) return currentFolderId;
        if (pathFolderIdMap[relativeDirPath]) return pathFolderIdMap[relativeDirPath];

        const segments = relativeDirPath.split('/').filter(Boolean);
        let parentId = currentFolderId;
        let accumulatedPath = '';

        for (const seg of segments) {
          accumulatedPath = accumulatedPath ? `${accumulatedPath}/${seg}` : seg;
          if (pathFolderIdMap[accumulatedPath]) {
            parentId = pathFolderIdMap[accumulatedPath];
            continue;
          }

          const existing = updatedFolders.find(
            (f) =>
              f.projectId === activeProject.id &&
              f.parentId === parentId &&
              f.name.toLowerCase() === seg.toLowerCase()
          );

          if (existing) {
            parentId = existing.id;
            pathFolderIdMap[accumulatedPath] = existing.id;
          } else {
            const createdFolder: FolderItem = {
              id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              projectId: activeProject.id,
              ownerId: currentUser?.id || 'usr_chiki',
              parentId,
              name: seg,
              driveFolderId: '',
              createdBy: currentUser?.username || 'chiki',
              createdAt: nowIso,
            };
            updatedFolders.push(createdFolder);
            parentId = createdFolder.id;
            pathFolderIdMap[accumulatedPath] = createdFolder.id;
          }
        }
        return parentId;
      };

      if (isFolderUpload) {
        for (const file of filesArray) {
          const relPath = (file as any).webkitRelativePath as string | undefined;
          if (relPath && relPath.includes('/')) {
            const dirPart = relPath.slice(0, relPath.lastIndexOf('/'));
            getOrCreateNestedFolderId(dirPart);
          }
        }
      }

      let driveFolderMap: Record<string, string> = {};
      if (googleAccessToken) {
        try {
          const res = await ensureProjectDriveHierarchy(activeProject, updatedFolders);
          driveFolderMap = res.folderMap;
        } catch (err) {
          console.warn('Could not sync folder hierarchy to Drive during upload:', err);
        }
      }

      for (const file of filesArray) {
        const relPath = (file as any).webkitRelativePath as string | undefined;
        let targetFolderId = currentFolderId;
        if (isFolderUpload && relPath && relPath.includes('/')) {
          const dirPart = relPath.slice(0, relPath.lastIndexOf('/'));
          targetFolderId = getOrCreateNestedFolderId(dirPart);
        }

        const ext = getFileExtension(file.name) || 'bin';
        const dataUrl = file.size <= 3 * 1024 * 1024 ? await readFileAsDataUrl(file) : '';
        const textPreview = await readFileTextSnippet(file, ext);

        let googleDocId = '';
        let googleDocUrl = '';

        if (googleAccessToken) {
          try {
            const parentDriveId = driveFolderMap[targetFolderId] || driveFolderMap.root || null;
            const editorKind = getGoogleEditorKind(ext);
            const uploadedDrive = await uploadFileToGoogleDrive(
              file.name,
              file,
              parentDriveId,
              googleAccessToken,
              Boolean(editorKind),
              true
            );
            googleDocId = uploadedDrive.googleDocId;
            googleDocUrl = uploadedDrive.googleDocUrl;
          } catch (err) {
            console.warn(`Could not upload ${file.name} to Google Drive:`, err);
          }
        }

        const docItem: DocumentItem = {
          id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          projectId: activeProject.id,
          ownerId: currentUser?.id || 'usr_chiki',
          folderId: targetFolderId,
          title: file.name,
          extension: ext,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          fileDataUrl: dataUrl,
          content: textPreview,
          googleDocId,
          googleDocUrl,
          assigneeUsername: currentUser?.username || 'chiki',
          assignedUsernames: [currentUser?.username || 'chiki'],
          status: 'draft',
          lastModifiedBy: currentUser?.username || 'chiki',
          lastSyncedAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        newDocuments.push(docItem);
      }

      const uploadedTargetLabel =
        newDocuments.length === 1
          ? newDocuments[0].title
          : `${newDocuments[0]?.title || 'archivos'} (+${newDocuments.length - 1})`;

      // Merge into the LATEST live workspaceRef.current so teammates' concurrent changes during upload are NEVER overwritten!
      const latestWs = workspaceRef.current;
      const existingFolderIds = new Set(latestWs.folders.map((f) => f.id));
      const newlyCreatedFolders = updatedFolders.filter((f) => !existingFolderIds.has(f.id));
      const mergedFolders = [...latestWs.folders, ...newlyCreatedFolders];

      const updatedWorkspace: WorkspaceData = {
        ...latestWs,
        folders: mergedFolders,
        documents: [...newDocuments, ...latestWs.documents],
        activities: appendProjectActivity(
          latestWs,
          activeProject.id,
          'subió',
          uploadedTargetLabel,
          'file_upload'
        ),
      };

      const synced = await saveWorkspace(updatedWorkspace, activeProject.id);
      for (const d of newDocuments.slice(0, 10)) {
        syncDocumentToFirestore(d).catch(() => {});
      }

      if (synced) {
        showToast(
          isFolderUpload
            ? `Carpeta subida y sincronizada con ${newDocuments.length} archivo(s) (${formatBytes(incomingTotalBytes)}).`
            : `${newDocuments.length} archivo(s) subido(s) y sincronizado(s) (${formatBytes(incomingTotalBytes)}).`
        );
      }
    } catch (err: any) {
      showToast(err?.message || 'Error al procesar los archivos subidos.');
    } finally {
      setIsSyncingDrive(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  // Open a compatible file in Google Docs / Sheets / Slides
  const handleOpenInGoogleEditor = async (docItem: DocumentItem) => {
    const ext = docItem.extension || getFileExtension(docItem.title);
    const editorKind = getGoogleEditorKind(ext);

    if (!editorKind) {
      showToast(
        `El archivo "${docItem.title}" (.${ext.toUpperCase()}) no se abre con editores de Google. Puedes extraerlo.`
      );
      return;
    }

    if (docItem.googleDocUrl) {
      window.open(docItem.googleDocUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (googleAccessToken && workspace && activeProject) {
      try {
        setIsSyncingDrive(true);
        showToast(`Abriendo "${docItem.title}" en ${getGoogleEditorLabel(editorKind)}...`);
        const { folderMap } = await ensureProjectDriveHierarchy(activeProject);
        const parentDriveId = folderMap[docItem.folderId] || folderMap.root || null;

        const hasBinary = Boolean(docItem.fileDataUrl && docItem.fileDataUrl.startsWith('data:'));
        const fileBlob = hasBinary
          ? dataUrlToBlob(docItem.fileDataUrl!, docItem.content, docItem.mimeType)
          : new Blob([docItem.content || ''], { type: 'text/plain;charset=utf-8' });

        const created = await uploadFileToGoogleDrive(
          docItem.title,
          fileBlob,
          parentDriveId,
          googleAccessToken,
          true,
          hasBinary
        );

        const updatedDoc: DocumentItem = {
          ...docItem,
          googleDocId: created.googleDocId,
          googleDocUrl: created.googleDocUrl,
          lastSyncedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const latestWs = workspaceRef.current;
        const updatedWorkspace: WorkspaceData = {
          ...latestWs,
          documents: latestWs.documents.map((d) => (d.id === docItem.id ? updatedDoc : d)),
        };

        await saveWorkspace(updatedWorkspace, docItem.projectId);
        syncDocumentToFirestore(updatedDoc).catch(() => {});

        // Verify if the newly created Drive file is publicly accessible by teammates with the link
        const privacyCheck = await detectGoogleUrlPrivacyStatus(
          created.googleDocUrl,
          created.googleDocId,
          googleAccessToken
        );
        if (privacyCheck.isPrivate) {
          setPrivateDriveAlert({
            docId: updatedDoc.id,
            docTitle: updatedDoc.title,
            googleDocId: created.googleDocId,
            helperUrl: buildGoogleSharingHelperUrl(
              created.googleDocId,
              editorKind,
              created.googleDocUrl
            ),
            docItem: updatedDoc,
          });
        } else {
          showToast(
            `"${updatedDoc.title}" subido a Google Drive y enlace compartido activado para todo el equipo.`
          );
        }

        window.open(created.googleDocUrl, '_blank', 'noopener,noreferrer');
      } catch (err: any) {
        showToast(err?.message || 'Error al abrir archivo en Google Drive.');
      } finally {
        setIsSyncingDrive(false);
      }
      return;
    }

    setGooglePromptModal({
      isOpen: true,
      title: `Inicia sesión con Google para abrir en ${getGoogleEditorLabel(editorKind)}`,
      description: `Para subir y abrir "${docItem.title}" automáticamente en ${getGoogleEditorLabel(editorKind)}, primero debes iniciar sesión con tu cuenta de Google.`,
      continueLocalLabel: 'O pegar un enlace compartido de Google manualmente',
      onContinueLocal: () => {
        setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
        setLinkingDocItem(docItem);
        setLinkGoogleUrlInput(docItem.googleDocUrl || '');
      },
    });
  };

  // Save or edit a linked Google Docs/Sheets/Slides URL on a file
  const handleSaveLinkedGoogleUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !linkingDocItem || !linkGoogleUrlInput.trim()) return;

    const rawInput = linkGoogleUrlInput.trim();
    const ext = linkingDocItem.extension || getFileExtension(linkingDocItem.title);
    const editorKind = getGoogleEditorKind(ext);
    const parsedId = parseGoogleDocId(rawInput);
    const finalUrl = normalizeGoogleShareUrl(rawInput, editorKind);

    const updatedDoc: DocumentItem = {
      ...linkingDocItem,
      googleDocId: parsedId,
      googleDocUrl: finalUrl,
      lastModifiedBy: currentUser?.username || linkingDocItem.lastModifiedBy,
      updatedAt: new Date().toISOString(),
    };

    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      documents: latestWs.documents.map((d) => (d.id === linkingDocItem.id ? updatedDoc : d)),
      activities: appendProjectActivity(
        latestWs,
        updatedDoc.projectId,
        'actualizó enlace de Google en',
        updatedDoc.title,
        'google_link'
      ),
    };

    await saveWorkspace(updatedWorkspace, updatedDoc.projectId);
    syncDocumentToFirestore(updatedDoc).catch(() => {});
    setLinkingDocItem(null);
    setLinkGoogleUrlInput('');

    let autoUnlocked = false;
    if (googleAccessToken && parsedId) {
      autoUnlocked = await makeDriveFileSharedWithLink(parsedId, googleAccessToken, 'writer');
    }
    const privacyCheck = await detectGoogleUrlPrivacyStatus(rawInput, parsedId, googleAccessToken);

    if (!autoUnlocked && privacyCheck.isPrivate) {
      setPrivateDriveAlert({
        docId: updatedDoc.id,
        docTitle: updatedDoc.title,
        googleDocId: parsedId,
        helperUrl: buildGoogleSharingHelperUrl(parsedId, editorKind, finalUrl),
        docItem: updatedDoc,
      });
      showToast(
        `Enlace guardado para "${updatedDoc.title}". Revisa que en Google Drive esté en "Cualquier persona con el enlace".`
      );
    } else {
      setPrivateDriveAlert((prev) => (prev?.docId === updatedDoc.id ? null : prev));
      showToast(`Enlace compartido de Google actualizado en "${updatedDoc.title}" para todo el grupo.`);
    }
  };

  // Extract / Download a Single File
  const handleExtractSingleFile = async (docItem: DocumentItem) => {
    try {
      const ext = docItem.extension || getFileExtension(docItem.title) || 'txt';
      let blob: Blob | null = null;

      if (docItem.googleDocId && getGoogleEditorKind(ext) && !googleAccessToken) {
        setGooglePromptModal({
          isOpen: true,
          title: 'Inicia sesión con Google para descargar este documento',
          description: `El archivo "${docItem.title}" está conectado con Google Docs/Sheets/Slides. Debes iniciar sesión con Google para exportar y descargar su última versión en formato .${ext.toUpperCase()}.`,
          continueLocalLabel: docItem.googleDocUrl
            ? 'Abrir el documento en Google en su lugar'
            : undefined,
          onContinueLocal: docItem.googleDocUrl
            ? () => {
                setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
                window.open(docItem.googleDocUrl, '_blank', 'noopener,noreferrer');
              }
            : undefined,
        });
        return;
      }

      if (docItem.googleDocId && googleAccessToken && getGoogleEditorKind(ext)) {
        showToast(`Extrayendo última versión de "${docItem.title}" desde Google Drive...`);
        blob = await exportGoogleWorkspaceFileBlob(docItem.googleDocId, ext, googleAccessToken);
      }

      if (!blob) {
        blob = dataUrlToBlob(
          docItem.fileDataUrl || '',
          docItem.content || `Archivo ${docItem.title}`,
          docItem.mimeType || 'application/octet-stream'
        );
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = docItem.title.includes('.') ? docItem.title : `${docItem.title}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Archivo "${docItem.title}" extraído.`);
    } catch {
      showToast('Error al extraer el archivo.');
    }
  };

  // Extract / Download an Entire Folder (and nested subfolders) as .ZIP
  const handleExtractFolderAsZip = async (
    targetFolderId: string,
    folderLabel: string,
    allowLocalOnly = false
  ) => {
    if (!activeProject) return;

    const collectDocsInTree = (folderId: string): DocumentItem[] => {
      const direct = projectDocuments.filter((d) => d.folderId === folderId);
      const children = projectFolders.filter((f) => f.parentId === folderId);
      return [...direct, ...children.flatMap((c) => collectDocsInTree(c.id))];
    };

    const treeDocs = collectDocsInTree(targetFolderId);
    const hasGoogleLinkedDocs = treeDocs.some((d) => {
      const ext = d.extension || getFileExtension(d.title) || 'txt';
      return Boolean(d.googleDocId && getGoogleEditorKind(ext));
    });

    if (hasGoogleLinkedDocs && !googleAccessToken && !allowLocalOnly) {
      setGooglePromptModal({
        isOpen: true,
        title: 'Inicia sesión con Google para extraer esta carpeta en .ZIP',
        description: `La carpeta "${folderLabel}" contiene documentos de Google Docs/Sheets/Slides. Inicia sesión con Google para incluir sus versiones actualizadas en el archivo .ZIP.`,
        continueLocalLabel: 'Generar .ZIP solo con archivos locales disponibles',
        onContinueLocal: () => {
          setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
          handleExtractFolderAsZip(targetFolderId, folderLabel, true);
        },
      });
      return;
    }

    setIsExtractingZip(true);
    try {
      const zip = new JSZip();

      const addFolderContentsToZip = async (folderId: string, zipFolder: JSZip) => {
        const docsInFolder = projectDocuments.filter((d) => d.folderId === folderId);
        for (const docItem of docsInFolder) {
          const ext = docItem.extension || getFileExtension(docItem.title) || 'txt';
          const fileName = docItem.title.includes('.') ? docItem.title : `${docItem.title}.${ext}`;

          let fileBlob: Blob | null = null;
          if (docItem.googleDocId && googleAccessToken && getGoogleEditorKind(ext)) {
            fileBlob = await exportGoogleWorkspaceFileBlob(
              docItem.googleDocId,
              ext,
              googleAccessToken
            );
          }
          if (!fileBlob) {
            fileBlob = dataUrlToBlob(
              docItem.fileDataUrl || '',
              docItem.content || '',
              docItem.mimeType || 'application/octet-stream'
            );
          }
          zipFolder.file(fileName, fileBlob);
        }

        const subFolders = projectFolders.filter((f) => f.parentId === folderId);
        for (const sub of subFolders) {
          const childZip = zipFolder.folder(sub.name);
          if (childZip) {
            await addFolderContentsToZip(sub.id, childZip);
          }
        }
      };

      await addFolderContentsToZip(targetFolderId, zip);
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const cleanName = folderLabel.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Carpeta_Proyecto';

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast(`Carpeta "${folderLabel}" extraída en formato .ZIP.`);
    } catch {
      showToast('Error al generar el archivo .ZIP de la carpeta.');
    } finally {
      setIsExtractingZip(false);
    }
  };

  // Change assignee of an uploaded file
  const handleChangeFileAssignee = async (docItem: DocumentItem, newAssignee: string) => {
    if (!workspace) return;
    const updatedDoc: DocumentItem = {
      ...docItem,
      assigneeUsername: newAssignee,
      updatedAt: new Date().toISOString(),
    };
    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      documents: latestWs.documents.map((d) => (d.id === docItem.id ? updatedDoc : d)),
    };
    await saveWorkspace(updatedWorkspace, docItem.projectId);
    syncDocumentToFirestore(updatedDoc).catch(() => {});
    showToast(`Archivo "${docItem.title}" asignado a @${newAssignee}.`);
  };

  // Delete File
  const handleDeleteDocument = (docItem: DocumentItem) => {
    if (!workspace) return;
    setConfirmDialog({
      isOpen: true,
      title: `¿Eliminar "${docItem.title}"?`,
      description:
        'Se eliminará el archivo del proyecto y liberará espacio de la cuota gratuita. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar archivo',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        if (docItem.googleDocId && googleAccessToken) {
          try {
            await deleteDriveItem(docItem.googleDocId, googleAccessToken);
          } catch (err) {
            console.warn('Could not delete from Drive:', err);
          }
        }
        const latestWs = workspaceRef.current;
        const updatedWorkspace: WorkspaceData = {
          ...latestWs,
          documents: latestWs.documents.filter((d) => d.id !== docItem.id),
          activities: appendProjectActivity(
            latestWs,
            docItem.projectId,
            'borró',
            docItem.title,
            'file_delete'
          ),
        };
        await saveWorkspace(updatedWorkspace, docItem.projectId);
        deleteFromFirestoreSubcollection(docItem.projectId, 'documents', docItem.id).catch(() => {});
        showToast(`Archivo "${docItem.title}" eliminado.`);
      },
    });
  };

  // Delete Folder
  const handleDeleteFolder = (folder: FolderItem) => {
    if (!workspace) return;
    setConfirmDialog({
      isOpen: true,
      title: `¿Eliminar la carpeta "${folder.name}"?`,
      description:
        'Los archivos dentro de esta carpeta pasarán a la raíz del proyecto para que no se pierda ningún trabajo.',
      confirmLabel: 'Eliminar carpeta',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        if (folder.driveFolderId && googleAccessToken) {
          try {
            await deleteDriveItem(folder.driveFolderId, googleAccessToken);
          } catch (err) {
            console.warn('Could not delete Drive folder:', err);
          }
        }
        const latestWs = workspaceRef.current;
        const updatedWorkspace: WorkspaceData = {
          ...latestWs,
          folders: latestWs.folders.filter((f) => f.id !== folder.id),
          documents: latestWs.documents.map((d) =>
            d.folderId === folder.id ? { ...d, folderId: 'root' } : d
          ),
        };
        await saveWorkspace(updatedWorkspace, folder.projectId);
        deleteFromFirestoreSubcollection(folder.projectId, 'folders', folder.id).catch(() => {});
        if (currentFolderId === folder.id) {
          setCurrentFolderId('root');
        }
        showToast(`Carpeta "${folder.name}" eliminada.`);
      },
    });
  };

  // Tasks Management Handlers
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !activeProject || !newTaskTitle.trim()) return;

    const nowIso = new Date().toISOString();
    const assignee = newTaskAssignee || currentUser?.username || 'chiki';
    const task: TaskItem = {
      id: `tsk_${Date.now()}`,
      projectId: activeProject.id,
      ownerId: currentUser?.id || 'usr_chiki',
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim(),
      assigneeUsername: assignee,
      dueDate: newTaskDueDate,
      status: newTaskStatus,
      completedAt: newTaskStatus === 'completed' ? nowIso : '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      tasks: [task, ...latestWs.tasks],
      activities: appendProjectActivity(
        latestWs,
        activeProject.id,
        'creó la tarea',
        task.title,
        'task_create'
      ),
    };

    await saveWorkspace(updatedWorkspace, activeProject.id);
    syncTaskToFirestore(task).catch(() => {});

    const isGroupTask =
      assignee.toLowerCase().trim() === 'all' || assignee.toLowerCase().trim() === 'todos';

    // Real-time in-app notification when assigning a task to a teammate or to the entire team
    if (firebaseUid && currentUser) {
      if (isGroupTask) {
        const teammates = activeProject.authorizedUsernames
          .map((u) => u.toLowerCase().trim())
          .filter((u) => u !== currentUser.username.toLowerCase().trim());

        teammates.forEach((uname) => {
          const targetUser = workspace.users.find(
            (u) => u.username.toLowerCase().trim() === uname
          );
          if (targetUser?.firebaseUid) {
            createInAppNotificationInFirestore({
              id: `ntf_tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              toUid: targetUser.firebaseUid,
              toUsername: targetUser.username,
              fromUid: firebaseUid,
              fromUsername: currentUser.username,
              projectId: activeProject.id,
              projectName: activeProject.name,
              kind: 'task_assigned',
              title: `Nueva tarea grupal creada por @${currentUser.username}`,
              message: `Se ha asignado a todo el equipo la tarea «${task.title}» (entrega ${task.dueDate}).`,
              targetSection: 'tasks',
            }).catch(() => {});
          }
        });
      } else if (assignee.toLowerCase().trim() !== currentUser.username.toLowerCase().trim()) {
        const targetUser = workspace.users.find(
          (u) => u.username.toLowerCase().trim() === assignee.toLowerCase().trim()
        );
        if (targetUser?.firebaseUid) {
          createInAppNotificationInFirestore({
            id: `ntf_tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            toUid: targetUser.firebaseUid,
            toUsername: targetUser.username,
            fromUid: firebaseUid,
            fromUsername: currentUser.username,
            projectId: activeProject.id,
            projectName: activeProject.name,
            kind: 'task_assigned',
            title: `Nueva tarea asignada por @${currentUser.username}`,
            message: `Te han asignado la tarea «${task.title}» (entrega ${task.dueDate}).`,
            targetSection: 'tasks',
          }).catch(() => {});
        }
      }
    }

    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowTaskModal(false);
    showToast(
      isGroupTask
        ? `Tarea grupal "${task.title}" asignada a todo el equipo.`
        : `Tarea asignada a @${task.assigneeUsername}.`
    );
  };

  const handleUpdateTaskStatus = async (task: TaskItem, nextStatus: TaskStatus) => {
    if (!workspace || !activeProject) return;
    const nowIso = new Date().toISOString();
    const updatedTask: TaskItem = {
      ...task,
      status: nextStatus,
      completedAt: nextStatus === 'completed' ? nowIso : '',
      updatedAt: nowIso,
    };
    const latestWs = workspaceRef.current;
    const nextActivities =
      nextStatus === 'completed' && task.status !== 'completed'
        ? appendProjectActivity(
            latestWs,
            activeProject.id,
            'completó la tarea',
            task.title,
            'task_complete'
          )
        : latestWs.activities;

    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      tasks: latestWs.tasks.map((t) => (t.id === task.id ? updatedTask : t)),
      activities: nextActivities,
    };
    await saveWorkspace(updatedWorkspace, task.projectId);
    syncTaskToFirestore(updatedTask).catch(() => {});
  };

  const handleDeleteTask = (task: TaskItem) => {
    if (!workspace) return;
    setConfirmDialog({
      isOpen: true,
      title: `¿Eliminar la tarea "${task.title}"?`,
      description: 'Esta tarea se borrará del proyecto.',
      confirmLabel: 'Eliminar tarea',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        const latestWs = workspaceRef.current;
        const updatedWorkspace: WorkspaceData = {
          ...latestWs,
          tasks: latestWs.tasks.filter((t) => t.id !== task.id),
          activities: appendProjectActivity(
            latestWs,
            task.projectId,
            'eliminó la tarea',
            task.title,
            'task_delete'
          ),
        };
        await saveWorkspace(updatedWorkspace, task.projectId);
        deleteFromFirestoreSubcollection(task.projectId, 'tasks', task.id).catch(() => {});
        showToast('Tarea eliminada.');
      },
    });
  };

  // Notice Board Handlers
  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !activeProject || !newNoticeTitle.trim() || !newNoticeMessage.trim()) return;

    const nowIso = new Date().toISOString();
    const notice: NoticeItem = {
      id: `not_${Date.now()}`,
      projectId: activeProject.id,
      ownerId: currentUser?.id || 'usr_chiki',
      title: newNoticeTitle.trim(),
      message: newNoticeMessage.trim(),
      priority: newNoticePriority,
      authorUsername: currentUser?.username || 'chiki',
      targetUsername: newNoticeTarget || 'all',
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      notices: [notice, ...latestWs.notices],
      activities: appendProjectActivity(
        latestWs,
        activeProject.id,
        'publicó en el tablón',
        notice.title,
        'notice_create'
      ),
    };

    await saveWorkspace(updatedWorkspace, activeProject.id);
    syncNoticeToFirestore(notice).catch(() => {});

    // Detect @username mentions in title or message and send real-time in-app notifications
    if (firebaseUid && currentUser) {
      const combinedText = `${notice.title} ${notice.message}`;
      const mentionMatches = Array.from(combinedText.matchAll(/@([a-zA-Z0-9_.-]{2,40})/g)).map(
        (m) => m[1].toLowerCase().trim()
      );
      const uniqueMentions = Array.from(new Set(mentionMatches));
      for (const mentionedUname of uniqueMentions) {
        if (mentionedUname === currentUser.username.toLowerCase().trim()) continue;
        const targetUser = workspace.users.find(
          (u) => u.username.toLowerCase().trim() === mentionedUname
        );
        if (targetUser?.firebaseUid) {
          createInAppNotificationInFirestore({
            id: `ntf_mnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            toUid: targetUser.firebaseUid,
            toUsername: targetUser.username,
            fromUid: firebaseUid,
            fromUsername: currentUser.username,
            projectId: activeProject.id,
            projectName: activeProject.name,
            kind: 'mention',
            title: `@${currentUser.username} te mencionó en el tablón`,
            message: `${notice.title}: ${notice.message.slice(0, 140)}`,
            targetSection: 'notices',
          }).catch(() => {});
        }
      }
    }

    setNewNoticeTitle('');
    setNewNoticeMessage('');
    setShowNoticeModal(false);
    showToast('Anuncio publicado en el tablón del proyecto.');
  };

  const handleToggleArchiveNotice = async (notice: NoticeItem) => {
    if (!workspace) return;
    const updatedNotice: NoticeItem = {
      ...notice,
      archived: !notice.archived,
      updatedAt: new Date().toISOString(),
    };
    const latestWs = workspaceRef.current;
    const updatedWorkspace: WorkspaceData = {
      ...latestWs,
      notices: latestWs.notices.map((n) => (n.id === notice.id ? updatedNotice : n)),
    };
    await saveWorkspace(updatedWorkspace, notice.projectId);
    syncNoticeToFirestore(updatedNotice).catch(() => {});
    showToast(updatedNotice.archived ? 'Anuncio archivado.' : 'Anuncio restaurado.');
  };

  const handleDeleteNotice = (notice: NoticeItem) => {
    if (!workspace) return;
    setConfirmDialog({
      isOpen: true,
      title: `¿Eliminar el anuncio "${notice.title}"?`,
      description: 'Se eliminará permanentemente del tablón del proyecto.',
      confirmLabel: 'Eliminar anuncio',
      isDanger: true,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        const latestWs = workspaceRef.current;
        const updatedWorkspace: WorkspaceData = {
          ...latestWs,
          notices: latestWs.notices.filter((n) => n.id !== notice.id),
        };
        await saveWorkspace(updatedWorkspace, notice.projectId);
        deleteFromFirestoreSubcollection(notice.projectId, 'notices', notice.id).catch(() => {});
        showToast('Anuncio eliminado.');
      },
    });
  };

  // Team Chat Handler
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !activeProject || !chatInput.trim()) return;

    const nowIso = new Date().toISOString();
    const pId = activeProject.id;
    const msg: ChatMessageItem = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: pId,
      ownerId: firebaseUid || currentUser?.id || 'usr_member',
      senderUsername: currentUser?.username || 'estudiante',
      text: chatInput.trim(),
      createdAt: nowIso,
    };

    setChatInput('');
    // 1. Optimistic local render (0ms latency)
    setLiveChatByProject((prev) => ({
      ...prev,
      [pId]: [...(prev[pId] || []), msg],
    }));

    // 2. Atomic Firestore append to /projects/{pId}/state/chat (instant live delivery to all teammates)
    let sent = await sendProjectChatMessageInFirestore(pId, msg);
    if (firebaseUid && !sent && currentUser) {
      // Auto-heal membership once if teammate UID was missing from memberUids, then retry immediately
      const joined = await joinProjectByIdInFirestore(pId, currentUser.username);
      if (joined) {
        sent = await sendProjectChatMessageInFirestore(pId, msg);
      }
    }
    if (firebaseUid && !sent) {
      showToast('No se pudo enviar el mensaje en tiempo real. Comprueba tu conexión.');
    }
    syncMessageToFirestore(msg).catch(() => {});
  };

  // Auto-scroll AI conversation on new response
  useEffect(() => {
    if (commMode === 'ai' && activeSection === 'assistant') {
      aiEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [aiMessages.length, isAiThinking, commMode, activeSection]);

  // Process local files attached to the AI Assistant (Images, PDF, DOCX, ZIP, Code/Text)
  const handleProcessAiFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const MAX_AI_FILES = 4;
    const MAX_AI_FILE_SIZE = 6 * 1024 * 1024; // 6 MB per file

    const remainingSlots = MAX_AI_FILES - aiAttachments.length;
    if (remainingSlots <= 0) {
      showToast('Máximo 4 archivos adjuntos por consulta a la IA.');
      return;
    }

    const toProcess = incoming.slice(0, remainingSlots);
    const prepared: (AiAttachmentPreview & { dataBase64?: string; textContent?: string })[] = [];

    const readAsDataUrl = (file: File): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
        reader.readAsDataURL(file);
      });

    for (const file of toProcess) {
      if (file.size > MAX_AI_FILE_SIZE) {
        showToast(`"${file.name}" supera el límite de 6 MB para adjuntar a la IA.`);
        continue;
      }

      const ext = getFileExtension(file.name).toLowerCase();
      const mime = file.type || '';
      const id = `ai_att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      try {
        // 1. Images -> Multimodal inlineData + live thumbnail preview
        if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
          const dataUrl = await readAsDataUrl(file);
          const resolvedMime = mime || `image/${ext === 'jpg' ? 'jpeg' : ext}`;
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          prepared.push({
            id,
            name: file.name,
            mimeType: resolvedMime,
            sizeBytes: file.size,
            previewUrl: dataUrl,
            dataBase64: base64,
          });
          continue;
        }

        // 2. PDF -> Multimodal inlineData (Gemini reads PDF pages directly)
        if (mime === 'application/pdf' || ext === 'pdf') {
          const dataUrl = await readAsDataUrl(file);
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          prepared.push({
            id,
            name: file.name,
            mimeType: 'application/pdf',
            sizeBytes: file.size,
            dataBase64: base64,
          });
          continue;
        }

        // 3. Word (.docx) -> Extract plain text from word/document.xml using JSZip
        if (ext === 'docx') {
          const zip = await JSZip.loadAsync(file);
          const xmlEntry = zip.file('word/document.xml');
          let extracted = '';
          if (xmlEntry) {
            const rawXml = await xmlEntry.async('string');
            extracted = rawXml
              .replace(/<\/w:p>/g, '\n')
              .replace(/<[^>]+>/g, ' ')
              .replace(/[ \t]{2,}/g, ' ')
              .replace(/\n{3,}/g, '\n\n')
              .trim();
          }
          prepared.push({
            id,
            name: file.name,
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            sizeBytes: file.size,
            textContent: extracted || '(Documento Word sin texto extraíble)',
          });
          continue;
        }

        // 4. ZIP archive -> Extract tree + text/code snippets using JSZip
        if (ext === 'zip') {
          const zip = await JSZip.loadAsync(file);
          const entries = Object.values(zip.files).filter((e) => !e.dir);
          const lines: string[] = [
            `Contenido del archivo ZIP (${entries.length} archivos):`,
            ...entries.slice(0, 60).map((e) => `- ${e.name}`),
          ];
          const textExts = new Set([
            'txt', 'md', 'json', 'js', 'ts', 'tsx', 'jsx', 'py', 'html', 'css',
            'sql', 'java', 'c', 'cpp', 'h', 'csv', 'xml', 'yml', 'yaml', 'sh',
          ]);
          let snippetBudget = 12000;
          for (const entry of entries.slice(0, 12)) {
            const entryExt = getFileExtension(entry.name).toLowerCase();
            if (textExts.has(entryExt) && snippetBudget > 400) {
              const txt = await entry.async('string');
              const slice = txt.slice(0, Math.min(2500, snippetBudget));
              lines.push(`\n--- Archivo interno: ${entry.name} ---\n${slice}`);
              snippetBudget -= slice.length;
            }
          }
          prepared.push({
            id,
            name: file.name,
            mimeType: 'application/zip',
            sizeBytes: file.size,
            textContent: lines.join('\n'),
          });
          continue;
        }

        // 5. Text / Code / CSV / JSON / Markdown / SQL
        const textContent = await file.text();
        prepared.push({
          id,
          name: file.name,
          mimeType: mime || 'text/plain',
          sizeBytes: file.size,
          textContent: textContent.slice(0, 24000),
        });
      } catch {
        showToast(`No se pudo procesar el archivo "${file.name}".`);
      }
    }

    if (prepared.length > 0) {
      setAiAttachments((prev) => [...prev, ...prepared].slice(0, MAX_AI_FILES));
    }
  };

  // Strictly Scoped Multimodal Project AI Assistant Handler
  const handleAskProjectAi = async (customPrompt?: string, forceVisualMode?: boolean) => {
    const questionText = (customPrompt ?? aiQuestion).trim();
    const pendingFiles = customPrompt ? [] : aiAttachments;
    const useVisualMode = forceVisualMode !== undefined ? forceVisualMode : aiVisualMode;

    if ((!questionText && pendingFiles.length === 0) || !activeProject || isAiThinking) return;

    const displayQuestion =
      questionText ||
      `Analiza ${pendingFiles.length === 1 ? 'el archivo adjuntado' : 'los archivos adjuntados'} y dame un resumen estructurado.`;

    const userMsg = {
      id: `ai_u_${Date.now()}`,
      role: 'user' as const,
      text: displayQuestion,
      timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      attachments: pendingFiles.map(({ id, name, mimeType, sizeBytes, previewUrl }) => ({
        id,
        name,
        mimeType,
        sizeBytes,
        previewUrl,
      })),
    };

    setAiMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) {
      setAiQuestion('');
      setAiAttachments([]);
      setAiVisualMode(false);
    }
    setIsAiThinking(true);

    try {
      const folderMap = new Map<string, string>(projectFolders.map((f) => [f.id, f.name]));
      const foldersSummary = projectFolders
        .map((f) => {
          const parentName =
            f.parentId && f.parentId !== 'root' ? folderMap.get(f.parentId) || 'Raíz' : 'Raíz';
          return `- Carpeta: "${f.name}" (Ubicación: ${parentName})`;
        })
        .join('\n');

      const documentsSummary = projectDocuments
        .map((d) => {
          const folderName =
            d.folderId && d.folderId !== 'root' ? folderMap.get(d.folderId) || 'Raíz' : 'Raíz';
          return `- Archivo: "${d.title}" (.${(
            d.extension ||
            getFileExtension(d.title) ||
            'bin'
          ).toUpperCase()}, Carpeta: ${folderName}, Tamaño: ${formatBytes(
            d.sizeBytes || 0
          )}, Responsable: @${d.assigneeUsername})\n  Resumen: ${d.content.slice(0, 260)}`;
        })
        .join('\n\n');

      const tasksSummary = projectTasks
        .map((t) => `- [${t.status}] ${t.title} (Responsable: @${t.assigneeUsername})`)
        .join('\n');

      const noticesSummary = projectNotices
        .filter((n) => !n.archived)
        .map((n) => `- [${n.priority.toUpperCase()}] ${n.title}: ${n.message}`)
        .join('\n');

      // Real-time project metrics for inline AI charts & KPI widgets
      const doneCount = projectTasks.filter((t) => t.status === 'completed').length;
      const inProgressCount = projectTasks.filter((t) => t.status === 'in_progress').length;
      const todoCount = projectTasks.filter((t) => t.status === 'pending').length;
      const totalTasksCount = projectTasks.length;
      const pctDone = totalTasksCount > 0 ? Math.round((doneCount / totalTasksCount) * 100) : 0;
      const usedBytes = projectDocuments.reduce((acc, d) => acc + (d.sizeBytes || 0), 0);
      const storagePct = Math.min(100, Math.round((usedBytes / MAX_PROJECT_STORAGE_BYTES) * 100));

      const memberStats = activeProject.authorizedUsernames
        .map((uname) => {
          const uLow = uname.toLowerCase();
          const uDone = projectTasks.filter(
            (t) => t.assigneeUsername.toLowerCase() === uLow && t.status === 'completed'
          ).length;
          const uTotalTasks = projectTasks.filter(
            (t) => t.assigneeUsername.toLowerCase() === uLow
          ).length;
          const uFiles = projectDocuments.filter(
            (d) => d.assigneeUsername.toLowerCase() === uLow
          ).length;
          return `  * @${uname}: ${uDone}/${uTotalTasks} tareas completadas, ${uFiles} archivos subidos`;
        })
        .join('\n');

      const statsSummary = [
        `- Progreso general de tareas: ${pctDone}% (${doneCount} completadas, ${inProgressCount} en progreso, ${todoCount} pendientes de ${totalTasksCount} totales)`,
        `- Total de carpetas: ${projectFolders.length} | Total de archivos: ${projectDocuments.length}`,
        `- Espacio ocupado: ${formatBytes(usedBytes)} / 50 MB (${storagePct}%)`,
        `- Aportación por miembro:\n${memberStats || '  * Sin datos por miembro'}`,
      ].join('\n');

      const res = await fetch('/api/ai/project-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: displayQuestion,
          visualMode: useVisualMode,
          attachments: pendingFiles.map(({ name, mimeType, dataBase64, textContent, sizeBytes }) => ({
            name,
            mimeType,
            dataBase64,
            textContent,
            sizeBytes,
          })),
          history: aiMessages.map((m) => ({ role: m.role, text: m.text })),
          projectContext: {
            name: activeProject.name,
            subject: activeProject.subject,
            description: activeProject.description,
            authorizedUsernames: activeProject.authorizedUsernames,
            dueDate: activeProject.dueDate.slice(0, 10),
            statsSummary,
            foldersSummary,
            documentsSummary,
            tasksSummary,
            noticesSummary,
          },
        }),
      });

      const rawText = await res.text();
      let data: { answer?: string; error?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      const replyText =
        res.ok && data.answer
          ? data.answer
          : data.error ||
            `No se pudo obtener respuesta de la IA (HTTP ${res.status}). Verifica que GEMINI_API_KEY esté configurada en Vercel -> Settings -> Environment Variables y que hayas hecho Redeploy.`;

      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai_a_${Date.now()}`,
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai_err_${Date.now()}`,
          role: 'assistant',
          text: `Error de conexión con la IA del proyecto${detail}. Comprueba tu conexión o revisa GEMINI_API_KEY en el servidor.`,
          timestamp: 'Ahora',
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  // Task Summary Metrics
  const taskMetrics = useMemo(() => {
    const total = projectTasks.length;
    const completed = projectTasks.filter((t) => t.status === 'completed').length;
    const inProgress = projectTasks.filter((t) => t.status === 'in_progress').length;
    const pending = projectTasks.filter((t) => t.status === 'pending').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, pending, pct };
  }, [projectTasks]);

  const filteredTasks = useMemo(() => {
    return projectTasks.filter((t) => {
      if (taskStatusFilter !== 'all' && t.status !== taskStatusFilter) return false;
      if (taskAssigneeFilter !== 'all') {
        const assigneeLow = t.assigneeUsername.toLowerCase().trim();
        const filterLow = taskAssigneeFilter.toLowerCase().trim();
        const isGroupTask = assigneeLow === 'all' || assigneeLow === 'todos';
        if (filterLow === 'group_only') {
          if (!isGroupTask) return false;
        } else if (assigneeLow !== filterLow && !isGroupTask) {
          return false;
        }
      }
      return true;
    });
  }, [projectTasks, taskStatusFilter, taskAssigneeFilter]);

  const visibleNotices = useMemo(() => {
    return projectNotices.filter((n) =>
      noticeArchiveView === 'archived' ? n.archived : !n.archived
    );
  }, [projectNotices, noticeArchiveView]);

  const daysRemaining = useMemo(() => {
    if (!activeProject?.dueDate) return 0;
    const due = new Date(activeProject.dueDate).getTime();
    const now = Date.now();
    return Math.max(0, Math.ceil((due - now) / (1000 * 60 * 60 * 24)));
  }, [activeProject]);

  // Filtered list for Tab 08 · Explorar Proyectos (must stay before early returns)
  const exploredProjects = useMemo(() => {
    const q = exploreSearchQuery.trim().toLowerCase();
    return (workspace?.projects || []).filter((proj) => {
      const isMember = isUserMemberOfProject(proj, currentUser);
      if (exploreFilter === 'open' && proj.hasPassword) return false;
      if (exploreFilter === 'protected' && !proj.hasPassword) return false;
      if (exploreFilter === 'others' && isMember) return false;
      if (!q) return true;
      return (
        proj.name.toLowerCase().includes(q) ||
        proj.subject.toLowerCase().includes(q) ||
        proj.description.toLowerCase().includes(q) ||
        proj.ownerUsername.toLowerCase().includes(q)
      );
    });
  }, [workspace?.projects, exploreSearchQuery, exploreFilter, isUserMemberOfProject, currentUser]);

  // Sync Windows Desktop Widgets & PC Notification preferences from Firestore + localStorage
  useEffect(() => {
    const localPrefs = loadLocalDesktopPrefs(firebaseUid || undefined);
    setDesktopPrefs(localPrefs);

    if (!firebaseUid) return;
    const unsub = subscribeToDesktopPreferences(firebaseUid, (cloudPrefs) => {
      if (cloudPrefs) {
        const normalized = normalizeDesktopPrefs(cloudPrefs);
        setDesktopPrefs(normalized);
        saveLocalDesktopPrefs(normalized, firebaseUid);
      }
    });
    return () => unsub();
  }, [firebaseUid]);

  const handleUpdateDesktopPrefs = useCallback(
    (next: DesktopPreferencesState) => {
      const normalized = normalizeDesktopPrefs(next);
      setDesktopPrefs(normalized);
      saveLocalDesktopPrefs(normalized, firebaseUid || undefined);
      if (firebaseUid) {
        void saveDesktopPreferencesToFirestore(firebaseUid, normalized);
      }
    },
    [firebaseUid]
  );

  const handleDesktopHeaderAction = useCallback(async () => {
    if (isTauriDesktopApp()) {
      setShowDesktopAppModal(true);
      return;
    }
    if (isCheckingInstallerDownload) return;
    setIsCheckingInstallerDownload(true);
    try {
      const result = await triggerWindowsInstallerDownload();
      if (result === 'downloaded') {
        setSyncBannerMessage(
          'Descargando Proyectos-Nebrija-Setup-Windows.exe · Si Windows muestra SmartScreen la primera vez: Mas informacion -> Ejecutar de todas formas.'
        );
      } else {
        setShowInstallerPendingModal(true);
      }
    } finally {
      setIsCheckingInstallerDownload(false);
    }
  }, [isCheckingInstallerDownload]);

  // Make document transparent when rendering the frameless /widget route
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isWidgetRoute = currentPath === '/widget';
    if (isWidgetRoute) {
      document.documentElement.style.background = 'transparent';
      document.body.style.background = 'transparent';
    } else {
      document.documentElement.style.background = '';
      document.body.style.background = '';
    }
    return () => {
      document.documentElement.style.background = '';
      document.body.style.background = '';
    };
  }, [currentPath]);

  // Auto-open enabled desktop widgets once when running inside the Windows Tauri App
  useEffect(() => {
    if (!isTauriDesktopApp() || currentPath === '/widget' || !currentUser) return;
    if (desktopWidgetsAutoOpenedRef.current) return;
    desktopWidgetsAutoOpenedRef.current = true;
    desktopPrefs.widgets
      .filter((w) => w.enabled)
      .forEach((w) => {
        void openDesktopWidgetWindow(w);
      });
  }, [currentUser, currentPath, desktopPrefs.widgets]);

  // Live Windows Desktop Notifications (PC only — skips initial hydration to prevent spam)
  useEffect(() => {
    if (!currentUser || currentPath === '/widget') return;

    const myClean = currentUser.username.trim().toLowerCase();
    const liveChatMessages = Object.values(liveChatByProject).flat();
    const msgMap = new Map<string, ChatMessageItem>();
    for (const m of workspace.messages || []) msgMap.set(m.id, m);
    for (const m of liveChatMessages) msgMap.set(m.id, m);
    const allMessages = Array.from(msgMap.values());
    const allNotices = workspace.notices || [];
    const allInvites = (workspace.invitations || []).filter((inv) => inv.status === 'pending');

    if (!desktopNotifsBootstrappedRef.current) {
      allMessages.forEach((m) => seenDesktopChatIdsRef.current.add(m.id));
      allNotices.forEach((n) => seenDesktopNoticeIdsRef.current.add(n.id));
      cloudNotifications.forEach((c) => seenDesktopCloudNotifIdsRef.current.add(c.id));
      allInvites.forEach((inv) => seenDesktopInviteIdsRef.current.add(inv.id));
      desktopNotifsBootstrappedRef.current = true;
      return;
    }

    const canNotify =
      desktopPrefs.notifications.enabled &&
      (isTauriDesktopApp() ||
        (typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'));

    // 1. Live team chat messages
    allMessages.forEach((m) => {
      if (!seenDesktopChatIdsRef.current.has(m.id)) {
        seenDesktopChatIdsRef.current.add(m.id);
        if (
          canNotify &&
          desktopPrefs.notifications.chat &&
          (m.senderUsername || '').toLowerCase() !== myClean
        ) {
          const proj = workspace.projects.find((p) => p.id === m.projectId);
          void sendDesktopNotification(
            `Nuevo mensaje en ${proj?.name || 'Chat del proyecto'}`,
            `@${m.senderUsername}: ${m.text}`
          );
        }
      }
    });

    // 2. Live project notices
    allNotices.forEach((n) => {
      if (!seenDesktopNoticeIdsRef.current.has(n.id)) {
        seenDesktopNoticeIdsRef.current.add(n.id);
        if (
          canNotify &&
          desktopPrefs.notifications.notices &&
          !n.archived &&
          (n.authorUsername || '').toLowerCase() !== myClean
        ) {
          const proj = workspace.projects.find((p) => p.id === n.projectId);
          void sendDesktopNotification(
            `Aviso en ${proj?.name || 'Proyecto'}: ${n.title}`,
            n.message
          );
        }
      }
    });

    // 3. Assigned tasks & @mentions from cloud notifications
    cloudNotifications.forEach((cn) => {
      if (!seenDesktopCloudNotifIdsRef.current.has(cn.id)) {
        seenDesktopCloudNotifIdsRef.current.add(cn.id);
        if (canNotify && !cn.read) {
          const allowKind =
            (cn.kind === 'task_assigned' && desktopPrefs.notifications.tasks) ||
            (cn.kind === 'mention' && desktopPrefs.notifications.mentions) ||
            (cn.kind !== 'task_assigned' && cn.kind !== 'mention');
          if (allowKind) {
            void sendDesktopNotification(cn.title, cn.message);
          }
        }
      }
    });

    // 4. Incoming project invitations
    allInvites.forEach((inv) => {
      if (!seenDesktopInviteIdsRef.current.has(inv.id)) {
        seenDesktopInviteIdsRef.current.add(inv.id);
        if (
          canNotify &&
          desktopPrefs.notifications.invitations &&
          inv.toUid === firebaseUid
        ) {
          void sendDesktopNotification(
            `Invitacion a ${inv.projectName}`,
            `@${inv.fromUsername} te ha invitado a unirte al proyecto.`
          );
        }
      }
    });

    // 5. Urgent deadlines (< 48h), once per day per item
    if (canNotify && desktopPrefs.notifications.deadlines) {
      const todayStamp = new Date().toISOString().slice(0, 10);
      const nowMs = Date.now();
      const fortyEightHoursMs = 48 * 60 * 60 * 1000;
      (workspace.tasks || [])
        .filter((t) => t.status !== 'completed' && t.dueDate)
        .forEach((t) => {
          const target = new Date(t.dueDate.length === 10 ? `${t.dueDate}T23:59:59` : t.dueDate);
          const diff = target.getTime() - nowMs;
          const key = `task-${t.id}-${todayStamp}`;
          if (diff > 0 && diff <= fortyEightHoursMs && !seenDesktopDeadlineKeysRef.current.has(key)) {
            seenDesktopDeadlineKeysRef.current.add(key);
            const hoursLeft = Math.max(1, Math.round(diff / (1000 * 60 * 60)));
            void sendDesktopNotification(
              `Entrega proxima (${hoursLeft}h): ${t.title}`,
              `Responsable: @${t.assigneeUsername} · Fecha limite ${t.dueDate}`
            );
          }
        });
    }
  }, [
    currentUser,
    currentPath,
    firebaseUid,
    workspace.messages,
    liveChatByProject,
    workspace.notices,
    workspace.tasks,
    workspace.projects,
    workspace.invitations,
    cloudNotifications,
    desktopPrefs.notifications,
  ]);

  // STANDALONE DESKTOP WIDGET ROUTE (/widget?id=<widgetId>) — Transparent frameless live widget
  if (currentPath === '/widget') {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const requestedId = params?.get('id') || '';
    const widgetConfig: DesktopWidgetConfig =
      desktopPrefs.widgets.find((w) => w.id === requestedId) ||
      desktopPrefs.widgets[0] || {
        id: 'widget-default',
        module: 'deadlines',
        size: '4x2',
        projectId: 'all',
        opacity: 0.92,
        locked: true,
        enabled: true,
      };

    if (!currentUser && !isLoadingWorkspace && firebaseAuthChecked) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-transparent p-2">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#0E0E12]/90 p-5 text-center text-[#F4F4F6] shadow-2xl">
            <BrandLogo size={36} />
            <p className="mt-3 text-xs font-semibold text-white">Inicia sesion para activar el widget</p>
            <p className="mt-1 text-[11px] text-[#8E8E9E]">
              Abre Proyectos Nebrija App e inicia sesion con Google para sincronizar tus datos.
            </p>
            <button
              type="button"
              onClick={() => {
                if (isTauriDesktopApp()) {
                  void focusMainDesktopWindow();
                } else {
                  navigateTo('/');
                }
              }}
              className="mt-3 rounded-lg bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
            >
              Abrir aplicacion
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="h-screen w-screen overflow-hidden bg-transparent p-1.5">
        <DesktopWidgetCard
          config={widgetConfig}
          projects={workspace.projects || []}
          tasks={workspace.tasks || []}
          notices={workspace.notices || []}
          messages={workspace.messages || []}
          currentUsername={currentUser?.username || ''}
          isStandaloneWindow
          onToggleTaskComplete={(task) => {
            void handleUpdateTaskStatus(task, 'completed');
          }}
          onToggleLock={(wid) => {
            const nextLocked = !widgetConfig.locked;
            const updatedWidgets = desktopPrefs.widgets.map((w) =>
              w.id === wid ? { ...w, locked: nextLocked } : w
            );
            handleUpdateDesktopPrefs({ ...desktopPrefs, widgets: updatedWidgets });
            void setDesktopWidgetPinned(wid, nextLocked);
          }}
          onCloseWidget={(wid) => {
            const updatedWidgets = desktopPrefs.widgets.map((w) =>
              w.id === wid ? { ...w, enabled: false } : w
            );
            handleUpdateDesktopPrefs({ ...desktopPrefs, widgets: updatedWidgets });
            void closeDesktopWidgetWindow(wid);
          }}
          onOpenMainApp={(section, projectId) => {
            if (isTauriDesktopApp()) {
              void focusMainDesktopWindow(section, projectId);
            } else {
              if (projectId) setSelectedProjectId(projectId);
              if (section) setActiveSection(section as BentoSectionTab);
              navigateTo('/');
            }
          }}
        />
      </div>
    );
  }

  // EXTERNAL SYSTEM BROWSER AUTH RELAY (/desktop-auth) — Used by Windows Desktop App to sign in via Chrome/Edge
  if (currentPath === '/desktop-auth') {
    return <DesktopAuthPage />;
  }

  // PUBLIC LEGAL ROUTES (/privacidad, /privacy, /terminos, /terms) — Always accessible without login
  if (currentPath === '/privacidad' || currentPath === '/privacy') {
    return <LegalPages page="privacy" onNavigate={navigateTo} />;
  }
  if (currentPath === '/terminos' || currentPath === '/terms') {
    return <LegalPages page="terms" onNavigate={navigateTo} />;
  }

  // PUBLIC / AUTHENTICATED TEACHER PRESENTATION MODE (?modo=profesor&proyecto=<id>) — Direct Read-Only Access Without Login
  if (isTeacherMode) {
    const liveMatchingProject =
      activeProject && (!teacherUrlProjectId || activeProject.id === teacherUrlProjectId)
        ? activeProject
        : workspace.projects.find((p) => p.id === teacherUrlProjectId) || null;

    const liveShowcase: TeacherShowcaseData | null =
      currentUser && liveMatchingProject && isUserMemberOfProject(liveMatchingProject, currentUser)
        ? {
            projectId: liveMatchingProject.id,
            name: liveMatchingProject.name,
            subject: liveMatchingProject.subject,
            description: liveMatchingProject.description,
            ownerUsername: liveMatchingProject.ownerUsername,
            authorizedUsernames: liveMatchingProject.authorizedUsernames,
            dueDate: liveMatchingProject.dueDate,
            githubUrl: liveMatchingProject.githubUrl || '',
            folders: workspace.folders.filter((f) => f.projectId === liveMatchingProject.id),
            documents: workspace.documents.filter((d) => d.projectId === liveMatchingProject.id),
            tasks: workspace.tasks.filter((t) => t.projectId === liveMatchingProject.id),
            updatedAt: liveMatchingProject.updatedAt,
          }
        : null;

    const resolvedShowcase = liveShowcase || publicShowcase;

    if (resolvedShowcase) {
      return (
        <TeacherModeView
          showcase={resolvedShowcase}
          isAuthenticated={Boolean(currentUser)}
          onExitTeacherMode={handleExitTeacherMode}
          onCopyShareLink={handleCopyTeacherLink}
          copiedLink={copiedTeacherLink}
        />
      );
    }

    if (isLoadingPublicShowcase) {
      return (
        <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="border border-[#24242E] bg-[#0E0E12] px-6 py-5 flex items-center gap-3">
            <RefreshCw className="w-4 h-4 text-[#3B82F6] animate-spin" />
            <span className="font-mono text-xs tracking-wider uppercase text-[#A1A1B2]">
              Cargando Modo Vista Profesor (Solo lectura)...
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-[#24242E] bg-[#0E0E12] p-8 text-center space-y-4">
          <Eye className="w-9 h-9 text-[#60A5FA] mx-auto" />
          <h1 className="font-display text-xl font-bold text-white">
            {publicShowcaseNotFound
              ? 'Presentación no encontrada'
              : 'Enlace de Vista Profesor incompleto'}
          </h1>
          <p className="text-xs text-[#9E9EAE] leading-relaxed">
            No se encontró un proyecto público para este enlace. Pide a un integrante del equipo que
            copie de nuevo el enlace directo desde el botón «Copiar enlace (?modo=profesor)».
          </p>
          <button
            type="button"
            onClick={handleExitTeacherMode}
            className="h-10 px-5 bg-white hover:bg-zinc-200 text-[#09090B] font-semibold text-xs uppercase tracking-wider cursor-pointer"
          >
            Ir a Proyectos Nebrija App
          </button>
        </div>
      </div>
    );
  }

  if (isLoadingWorkspace || !firebaseAuthChecked) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] text-[#141413] flex items-center justify-center p-6">
        <div className="rounded-2xl border border-[#E6E4DD] bg-white px-6 py-5 shadow-xs flex items-center gap-3">
          <RefreshCw className="w-4 h-4 text-[#D97757] animate-spin" />
          <span className="text-xs font-medium text-[#5E5D59]">
            Cargando tu espacio de trabajo...
          </span>
        </div>
      </div>
    );
  }

  // 1. AUTOMATIC FIRST-TIME ONBOARDING GUIDE
  if (showOnboarding && !currentUser) {
    return (
      <ChikiOnboardingModal
        onComplete={() => {
          localStorage.setItem('chikihub_onboarding_seen_v4', 'true');
          setShowOnboarding(false);
        }}
      />
    );
  }

  // 2. PUBLIC WELCOME & LOGIN PAGE (CLAUDE WARM PARCMENT AESTHETIC, BEGINNER-FRIENDLY)
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] text-[#141413] flex flex-col justify-between">
        {/* Clean Header (No Descargar App button) */}
        <header className="sticky top-0 z-30 border-b border-[#E6E4DD] bg-[#FAF9F5]/95 backdrop-blur-xs">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-8 py-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/');
              }}
              className="inline-flex items-center gap-2.5 font-display font-bold text-lg tracking-tight text-[#141413] whitespace-nowrap"
            >
              <BrandLogo size={28} />
              <span>Proyectos Nebrija</span>
            </a>

            <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#5E5D59]">
              <a href="#como-funciona" className="hover:text-[#141413] transition-colors">
                Cómo funciona
              </a>
              <a
                href="/privacidad"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/privacidad');
                }}
                className="hover:text-[#141413] transition-colors"
              >
                Política de Privacidad
              </a>
              <a
                href="/terminos"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/terminos');
                }}
                className="hover:text-[#141413] transition-colors"
              >
                Términos de Servicio
              </a>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (needsProfileSetup) {
                  document.getElementById('acceso-grupo')?.scrollIntoView({ behavior: 'smooth' });
                } else {
                  handleGoogleAccountSignIn();
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#D97757] hover:bg-[#C6613F] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              {needsProfileSetup ? 'Completar mi perfil' : 'Entrar con Google'}
            </button>
          </div>
        </header>

        {/* Main Welcome Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Clear, Beginner-Friendly Explanation */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#FBEAE4] border border-[#D97757]/30 text-xs font-semibold text-[#C6613F]">
                <span>Plataforma de trabajos en grupo · 100% gratuita</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#141413] tracking-tight leading-[1.12]">
                Organiza los proyectos de clase con tu equipo de forma sencilla.
              </h1>

              <p className="text-base text-[#5E5D59] leading-relaxed max-w-2xl">
                Un espacio claro donde todos los compañeros del grupo podéis subir archivos, editar documentos juntos en{' '}
                <strong className="text-[#141413]">Google Docs, Sheets y Slides</strong>, repartir tareas y descargar todo el proyecto en{' '}
                <code className="font-mono text-[#141413]">.ZIP</code> cuando toque entregarlo.
              </p>

              {/* 3 Simple Step Cards: How It Works */}
              <div id="como-funciona" className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-5 rounded-2xl border border-[#E6E4DD] bg-white space-y-2 shadow-2xs">
                  <div className="w-9 h-9 rounded-xl bg-[#FBEAE4] text-[#C6613F] flex items-center justify-center font-display font-bold text-base">
                    1
                  </div>
                  <h2 className="font-display font-bold text-base text-[#141413]">
                    Crea o únete a tu grupo
                  </h2>
                  <p className="text-xs text-[#5E5D59] leading-relaxed">
                    Entra con Google, elige tu <code className="font-mono text-[#141413]">@usuario</code> y crea un proyecto o únete al que haya creado tu compañero.
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-[#E6E4DD] bg-white space-y-2 shadow-2xs">
                  <div className="w-9 h-9 rounded-xl bg-[#FBEAE4] text-[#C6613F] flex items-center justify-center font-display font-bold text-base">
                    2
                  </div>
                  <h2 className="font-display font-bold text-base text-[#141413]">
                    Sube archivos y Google Docs
                  </h2>
                  <p className="text-xs text-[#5E5D59] leading-relaxed">
                    Sube archivos desde tu ordenador o pega el enlace de un documento de Google para editarlo todos a la vez.
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-[#E6E4DD] bg-white space-y-2 shadow-2xs">
                  <div className="w-9 h-9 rounded-xl bg-[#FBEAE4] text-[#C6613F] flex items-center justify-center font-display font-bold text-base">
                    3
                  </div>
                  <h2 className="font-display font-bold text-base text-[#141413]">
                    Reparte tareas y descarga .ZIP
                  </h2>
                  <p className="text-xs text-[#5E5D59] leading-relaxed">
                    Apunta qué hace cada uno (o tareas para todo el grupo) y descarga la carpeta entera en <code className="font-mono text-[#141413]">.ZIP</code> con un clic.
                  </p>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Clean Sign-In / First-Time @Username Setup Card */}
            <div
              id="acceso-grupo"
              className="lg:col-span-5 rounded-2xl border border-[#DEDAD0] bg-white p-6 sm:p-8 shadow-sm space-y-6"
            >
              {!needsProfileSetup ? (
                <div className="space-y-6">
                  <div className="space-y-1.5 border-b border-[#E6E4DD] pb-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#C6613F]">
                      Acceso de estudiantes
                    </span>
                    <h2 className="font-display font-bold text-2xl text-[#141413]">
                      Entra a tu espacio de trabajo
                    </h2>
                    <p className="text-xs text-[#5E5D59]">
                      Inicia sesión con tu cuenta de Google para ver tus proyectos en tiempo real.
                    </p>
                  </div>

                  {authError && (
                    <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-[#B91C1C]">
                      {authError}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isGoogleLoggingIn}
                    onClick={handleGoogleAccountSignIn}
                    className="w-full h-12 rounded-xl bg-[#141413] hover:bg-[#2A2927] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-3 transition-colors cursor-pointer shadow-xs"
                  >
                    {isGoogleLoggingIn ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-[#D97757]" />
                        <span>Conectando con Google...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                          />
                          <path
                            fill="#34A853"
                            d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                          />
                        </svg>
                        <span>Continuar con Google</span>
                      </>
                    )}
                  </button>

                  {isTauriDesktopApp() && isGoogleLoggingIn && desktopLoginPrompt && (
                    <div className="rounded-xl border border-[#D97757]/40 bg-[#FAF9F5] p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#C6613F]">
                          {copiedDesktopAuthLink
                            ? 'Enlace copiado al portapapeles'
                            : 'Continúa en tu navegador'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void cancelDesktopBrowserLogin()}
                          className="shrink-0 rounded-md border border-[#DEDAD0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#5E5D59] hover:text-[#141413] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>

                      <p className="text-[#5E5D59] leading-relaxed text-[11px]">
                        Abre tu navegador y pega este enlace (<strong className="text-[#141413]">Ctrl + V</strong>) para iniciar sesión:
                      </p>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          readOnly
                          value={desktopLoginPrompt.authUrl}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-[#DEDAD0] font-mono text-[11px] text-[#141413]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyDesktopAuthUrl(desktopLoginPrompt.authUrl)}
                          className="h-9 px-3 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-[11px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          {copiedDesktopAuthLink ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-[#FAF9F5] border border-[#E6E4DD] p-4 space-y-2.5 text-xs text-[#5E5D59]">
                    <div className="flex items-center gap-2 font-semibold text-[#141413]">
                      <CheckCircle2 className="w-4 h-4 text-[#2E6F40] shrink-0" />
                      <span>Sincronización instantánea con tu grupo</span>
                    </div>
                    <p className="leading-relaxed">
                      Cada compañero entra con su propia cuenta. Todo lo que subáis o editéis aparece al instante en las pantallas de todos.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-1 border-b border-[#E6E4DD] pb-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#2E6F40]">
                      Último paso
                    </span>
                    <h2 className="font-display font-bold text-2xl text-[#141413]">
                      Elige tu @usuario
                    </h2>
                    <p className="text-xs text-[#5E5D59]">
                      Con este nombre te encontrarán tus compañeros para invitarte a los proyectos.
                    </p>
                  </div>

                  <div className="px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#2E6F40] truncate">
                      Conectado: <strong className="text-[#141413]">{googleUserEmail}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleLogoutStudent}
                      className="text-[11px] text-[#5E5D59] hover:text-[#141413] underline shrink-0 cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>

                  <form onSubmit={handleCompleteCloudProfile} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                        Tu nombre de usuario
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#C6613F]">
                          @
                        </span>
                        <input
                          type="text"
                          required
                          value={authUsername}
                          onChange={(e) => setAuthUsername(e.target.value)}
                          placeholder="ej. adrian, lucia..."
                          className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-sm text-[#141413] focus:outline-none focus:border-[#D97757]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                        Tu nombre visible
                      </label>
                      <input
                        type="text"
                        required
                        value={authDisplayName}
                        onChange={(e) => setAuthDisplayName(e.target.value)}
                        placeholder="ej. Adrián Belvis"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-sm text-[#141413] focus:outline-none focus:border-[#D97757]"
                      />
                    </div>

                    {authError && (
                      <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-[#B91C1C]">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="w-full h-11 rounded-xl bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {isSavingProfile ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <>
                          <span>Entrar a Proyectos Nebrija</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Google Workspace Transparency Section */}
          <section className="rounded-2xl border border-[#E6E4DD] bg-white p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#C6613F]">
                Google Drive y Docs
              </span>
              <h3 className="font-display font-bold text-base text-[#141413]">
                Integración directa con Google
              </h3>
              <p className="text-xs text-[#5E5D59] leading-relaxed">
                Conectamos con tu cuenta únicamente cuando lo autorizas para abrir documentos Word, Excel y PowerPoint en Google Docs, Sheets y Slides.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#2E6F40]">
                Privacidad garantizada
              </span>
              <h3 className="font-display font-bold text-base text-[#141413]">
                Tus archivos personales son privados
              </h3>
              <p className="text-xs text-[#5E5D59] leading-relaxed">
                Cumplimos con la política de Uso Limitado de Google API. La web solo gestiona los archivos que subas o vincules dentro de tus proyectos.
              </p>
            </div>

            <div className="space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#5E5D59]">
                  Información legal
                </span>
                <h3 className="font-display font-bold text-base text-[#141413]">
                  Soporte y documentación
                </h3>
                <p className="text-xs text-[#5E5D59] leading-relaxed">
                  Contacto directo: <span className="font-mono text-[#141413]">adrianbelvis14@gmail.com</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="/privacidad"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/privacidad');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-xs font-medium text-[#141413]"
                >
                  Política de Privacidad
                </a>
                <a
                  href="/terminos"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/terminos');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-xs font-medium text-[#141413]"
                >
                  Términos de Servicio
                </a>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E6E4DD] bg-white px-6 py-5">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#87867F]">
            <span>
              © 2026 <strong className="text-[#141413]">Proyectos Nebrija App</strong> (ChikiHub) · adrianbelvis14@gmail.com
            </span>
            <div className="flex items-center gap-5">
              <a
                href="/privacidad"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/privacidad');
                }}
                className="hover:text-[#141413] underline transition-colors"
              >
                Política de Privacidad
              </a>
              <a
                href="/terminos"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/terminos');
                }}
                className="hover:text-[#141413] underline transition-colors"
              >
                Términos de Servicio
              </a>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Helper to render clean file icon in Claude's warm palette
  const renderTechnicalFileIcon = (docItem: DocumentItem) => {
    const ext = (docItem.extension || getFileExtension(docItem.title) || 'bin').toLowerCase();
    const editorKind = getGoogleEditorKind(ext);

    let iconColor = 'text-[#5E5D59] border-[#E6E4DD] bg-[#FAF9F5]';
    let IconComponent = FileArchive;

    if (
      canOpenInBuiltInViewer(docItem.title, docItem.extension) &&
      !isZipArchiveFile(docItem.title, docItem.extension)
    ) {
      iconColor = 'text-[#C6613F] border-[#D97757]/30 bg-[#FBEAE4]';
      IconComponent = FileCode2;
    } else if (editorKind === 'docs') {
      iconColor = 'text-[#C6613F] border-[#D97757]/30 bg-[#FBEAE4]';
      IconComponent = FileText;
    } else if (editorKind === 'sheets') {
      iconColor = 'text-[#2E6F40] border-emerald-200 bg-emerald-50';
      IconComponent = FileSpreadsheet;
    } else if (editorKind === 'slides') {
      iconColor = 'text-amber-700 border-amber-200 bg-amber-50';
      IconComponent = Presentation;
    } else if (ext === 'pdf') {
      iconColor = 'text-[#B91C1C] border-red-200 bg-red-50';
      IconComponent = FileText;
    }

    return (
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${iconColor}`}>
        <IconComponent className="w-5 h-5" />
      </div>
    );
  };

  // Normalize activeSection so 'overview', 'assistant', or 'stats' map cleanly to 'files',
  // and 'explore' maps to the unified 'projects' view.
  const effectiveTab: 'files' | 'tasks' | 'notices' | 'projects' =
    activeSection === 'tasks'
      ? 'tasks'
      : activeSection === 'notices'
        ? 'notices'
        : activeSection === 'projects' || activeSection === 'explore'
          ? 'projects'
          : 'files';

  // 3. MAIN BEGINNER-FRIENDLY WORKSPACE (CLAUDE WARM AESTHETIC)
  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#141413] flex flex-col">
      {/* Hidden File & Folder Upload Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={(e) => processUploadedFileList(e.target.files, false)}
        className="hidden"
      />
      <input
        ref={(el) => {
          folderInputRef.current = el;
          if (el) {
            el.setAttribute('webkitdirectory', '');
            el.setAttribute('directory', '');
          }
        }}
        type="file"
        multiple
        onChange={(e) => processUploadedFileList(e.target.files, true)}
        className="hidden"
      />

      {/* Instant On-Screen Floating Invitation Alert Card */}
      {liveInviteToast && (
        <div className="fixed top-20 right-5 z-50 w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border border-[#D97757] bg-white shadow-xl overflow-hidden">
          <div className="h-1.5 w-full bg-[#D97757]" />
          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg border border-[#D97757]/30 bg-[#FBEAE4] flex items-center justify-center text-[#C6613F] shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase text-[#C6613F] block">
                    Invitación a un proyecto
                  </span>
                  <p className="text-xs font-bold text-[#141413]">
                    @{liveInviteToast.fromUsername} te ha invitado
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveInviteToast(null)}
                className="text-[#87867F] hover:text-[#141413] cursor-pointer"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5E5D59] leading-relaxed">
              Te han invitado al proyecto{' '}
              <strong className="text-[#141413]">«{liveInviteToast.projectName}»</strong>
              {liveInviteToast.projectSubject ? ` (${liveInviteToast.projectSubject})` : ''}.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleRespondInvitation(liveInviteToast, 'accepted')}
                className="h-9 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Unirme</span>
              </button>
              <button
                type="button"
                onClick={() => handleRespondInvitation(liveInviteToast, 'declined')}
                className="h-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#5E5D59] hover:text-[#B91C1C] font-semibold text-xs cursor-pointer"
              >
                Rechazar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Private Google Drive Link Warning & Sharing Helper Notification */}
      {privateDriveAlert && (
        <div className="fixed bottom-16 right-5 z-50 w-[calc(100%-2.5rem)] max-w-md rounded-2xl border border-amber-300 bg-white shadow-xl overflow-hidden">
          <div className="h-1.5 w-full bg-amber-500" />
          <div className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 flex items-center justify-center text-amber-700 shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase text-amber-800 block">
                    Importante: Documento en modo privado
                  </span>
                  <p className="text-xs font-bold text-[#141413] truncate max-w-[260px]">
                    {privateDriveAlert.docTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrivateDriveAlert(null)}
                className="text-[#87867F] hover:text-[#141413] cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[#5E5D59] leading-relaxed space-y-1.5">
              <p>
                Por defecto Google crea los archivos en privado. Para que tus compañeros puedan entrar y editar:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-xs text-[#141413]">
                <li>
                  Pulsa abajo en <strong>Abrir en Google para compartir</strong> y dale al botón <strong>Compartir</strong> (arriba a la derecha).
                </li>
                <li>
                  Cambia <em>Restringido</em> a <strong className="text-[#C6613F]">Cualquier persona con el enlace</strong> (permiso <strong>Editor</strong>).
                </li>
                <li>
                  Copia el nuevo enlace y pégalo pulsando <strong>Cambiar enlace</strong>.
                </li>
              </ol>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={privateDriveAlert.helperUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-9 px-3 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir en Google para compartir</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setLinkingDocItem(privateDriveAlert.docItem);
                  setLinkGoogleUrlInput(privateDriveAlert.docItem.googleDocUrl || '');
                  setPrivateDriveAlert(null);
                }}
                className="h-9 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#C6613F]" />
                <span>Cambiar enlace</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {syncBannerMessage && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-[#141413] bg-[#141413] text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3">
          <p className="text-xs font-medium">{syncBannerMessage}</p>
          <button
            type="button"
            onClick={() => setSyncBannerMessage(null)}
            className="text-white/70 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ==================== SINGLE CLEAN TOP HEADER ==================== */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DD] bg-white/95 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-8 py-3.5">
          {/* Left: Brand + Current Project Quick Switcher */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveSection(activeProject ? 'files' : 'projects')}
              className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandLogo size={26} />
              <span>Proyectos Nebrija</span>
            </button>

            {activeProject && (
              <>
                <span className="hidden sm:inline text-[#DEDAD0]">/</span>
                <button
                  type="button"
                  onClick={() => setActiveSection('projects')}
                  title="Cambiar de proyecto o explorar proyectos de clase"
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E6E4DD] bg-[#FAF9F5] hover:border-[#D97757] text-xs font-semibold text-[#141413] truncate max-w-[240px] cursor-pointer transition-colors"
                >
                  <Folder className="w-3.5 h-3.5 text-[#C6613F] shrink-0" />
                  <span className="truncate">{activeProject.name}</span>
                  <span className="text-[10px] font-normal text-[#87867F] shrink-0">(Cambiar)</span>
                </button>
              </>
            )}
          </div>

          {/* Right: History + Notifications + User Profile & Logout */}
          <div className="flex items-center gap-2 shrink-0 relative">
            {activeProject && (
              <button
                type="button"
                onClick={() => setShowActivityDrawer(true)}
                title="Ver qué ha hecho cada compañero recientemente"
                className="h-9 px-3 rounded-lg border border-[#E6E4DD] bg-[#FAF9F5] hover:border-[#141413] text-[#5E5D59] hover:text-[#141413] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <History className="w-4 h-4 text-[#C6613F]" />
                <span className="hidden md:inline text-xs font-medium">Historial</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowNotificationsPanel((prev) => !prev)}
              title="Notificaciones e invitaciones"
              className={`relative h-9 w-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                showNotificationsPanel
                  ? 'border-[#141413] bg-[#141413] text-white'
                  : totalUnreadNotificationsCount > 0
                    ? 'border-[#D97757] bg-[#FBEAE4] text-[#C6613F]'
                    : 'border-[#E6E4DD] bg-[#FAF9F5] text-[#5E5D59] hover:border-[#141413] hover:text-[#141413]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {totalUnreadNotificationsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D97757] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalUnreadNotificationsCount > 99 ? '99+' : totalUnreadNotificationsCount}
                </span>
              )}
            </button>

            <NotificationsBellPanel
              isOpen={showNotificationsPanel}
              onClose={() => setShowNotificationsPanel(false)}
              invitations={myIncomingInvitations}
              activityNotifications={allActivityNotifications}
              onRespondInvitation={handleRespondInvitation}
              onClickActivityNotification={handleClickActivityNotification}
              onMarkAllRead={handleMarkAllNotificationsRead}
            />

            <div className="flex items-center gap-1.5 pl-1 border-l border-[#E6E4DD]">
              <span className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#E6E4DD] font-mono text-xs text-[#141413] whitespace-nowrap">
                @{currentUser.username}
              </span>
              <button
                type="button"
                onClick={handleLogoutStudent}
                title="Cerrar sesión"
                className="h-9 px-2.5 rounded-lg border border-[#E6E4DD] bg-[#FAF9F5] hover:border-red-300 text-[#5E5D59] hover:text-[#B91C1C] inline-flex items-center gap-1 text-xs font-medium cursor-pointer shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ==================== MAIN WORKSPACE CONTAINER ==================== */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Optional Google Drive Connection Banner if not connected yet */}
        {!googleUserEmail && (
          <div className="rounded-2xl border border-[#D97757]/40 bg-[#FBEAE4]/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#D97757]/30 flex items-center justify-center text-[#C6613F] shrink-0">
                <HardDrive className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#141413]">
                  Conecta tu cuenta de Google para sincronizar con Google Drive
                </p>
                <p className="text-xs text-[#5E5D59]">
                  Así podrás abrir archivos Word, Excel y PowerPoint directamente en Google Docs, Sheets y Slides.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGoogleConnect}
              disabled={isGoogleLoggingIn}
              className="h-9 px-4 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              {isGoogleLoggingIn ? 'Conectando...' : 'Conectar Google'}
            </button>
          </div>
        )}

        {/* If user has no active project yet and isn't on the projects view, show a warm welcome empty state */}
        {!activeProject && effectiveTab !== 'projects' ? (
          <div className="rounded-2xl border border-[#E6E4DD] bg-white p-8 sm:p-12 text-center space-y-5 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#FBEAE4] border border-[#D97757]/30 flex items-center justify-center text-[#C6613F] mx-auto">
              <Folder className="w-7 h-7" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-display text-2xl font-bold text-[#141413]">
                Empieza creando un proyecto o uniéndote a tu grupo
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Todavía no estás dentro de ningún proyecto. Puedes crear uno nuevo para tu equipo o buscar el que haya creado un compañero.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={openCreateProjectModal}
                className="h-11 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Crear un proyecto nuevo</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('projects')}
                className="h-11 px-5 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#C6613F]" />
                <span>Buscar proyectos de compañeros ({workspace?.projects.length || 0})</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ==================== ACTIVE PROJECT HEADER + SINGLE CLEAR 4-TAB NAVIGATION ==================== */}
            {activeProject && effectiveTab !== 'projects' && (
              <div className="rounded-2xl border border-[#E6E4DD] bg-white shadow-2xs overflow-hidden">
                {/* Project Identity & Team Members Bar */}
                <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E6E4DD]">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#FBEAE4] text-[#C6613F] font-semibold">
                        {activeProject.subject}
                      </span>
                      <span className="text-[#87867F] inline-flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="w-3.5 h-3.5" />
                        Entrega: {new Date(activeProject.dueDate).toLocaleDateString('es-ES')} ({daysRemaining} días)
                      </span>
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] tracking-tight">
                      {activeProject.name}
                    </h1>
                    {activeProject.description && (
                      <p className="text-xs sm:text-sm text-[#5E5D59] leading-relaxed max-w-2xl">
                        {activeProject.description}
                      </p>
                    )}
                  </div>

                  {/* Team Members & Single Action Buttons (Invite / Edit Project) */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[#87867F] mr-1">Equipo:</span>
                      {activeProject.authorizedUsernames.map((uname) => (
                        <span
                          key={uname}
                          className="px-2.5 py-1 rounded-md border border-[#E6E4DD] bg-[#FAF9F5] font-mono text-xs text-[#141413]"
                        >
                          @{uname}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={openEditProjectModal}
                        className="h-9 px-3.5 rounded-xl bg-[#FBEAE4] hover:bg-[#F5D6CA] border border-[#D97757]/30 text-xs font-semibold text-[#C6613F] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Invitar compañeros</span>
                      </button>
                      {isProjectOwner(activeProject) && (
                        <button
                          type="button"
                          onClick={openEditProjectModal}
                          className="h-9 px-3.5 rounded-xl border border-[#DEDAD0] bg-white hover:border-[#141413] text-xs font-medium text-[#5E5D59] hover:text-[#141413] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Ajustes del proyecto</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Single Clean 4-Tab Bar (Zero Duplication, Easy to Understand) */}
                <div className="bg-[#FAF9F5] px-4 sm:px-6 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveSection('files')}
                      className={`px-4 py-3.5 text-xs sm:text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                        effectiveTab === 'files'
                          ? 'border-[#D97757] text-[#141413] bg-white'
                          : 'border-transparent text-[#5E5D59] hover:text-[#141413]'
                      }`}
                    >
                      <Folder className="w-4 h-4 text-[#C6613F]" />
                      <span>1. Archivos y Carpetas</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#EFECE6] font-mono text-[11px] text-[#5E5D59]">
                        {projectDocuments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection('tasks')}
                      className={`px-4 py-3.5 text-xs sm:text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                        effectiveTab === 'tasks'
                          ? 'border-[#D97757] text-[#141413] bg-white'
                          : 'border-transparent text-[#5E5D59] hover:text-[#141413]'
                      }`}
                    >
                      <CheckSquare className="w-4 h-4 text-[#2E6F40]" />
                      <span>2. Tareas del Equipo</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#EFECE6] font-mono text-[11px] text-[#5E5D59]">
                        {taskMetrics.completed}/{taskMetrics.total}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveSection('notices')}
                      className={`px-4 py-3.5 text-xs sm:text-sm font-semibold border-b-2 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                        effectiveTab === 'notices'
                          ? 'border-[#D97757] text-[#141413] bg-white'
                          : 'border-transparent text-[#5E5D59] hover:text-[#141413]'
                      }`}
                    >
                      <Bell className="w-4 h-4 text-amber-700" />
                      <span>3. Tablón de Avisos</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#EFECE6] font-mono text-[11px] text-[#5E5D59]">
                        {projectNotices.filter((n) => !n.archived).length}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveSection('projects')}
                    className="py-2 px-3 rounded-lg border border-[#DEDAD0] bg-white hover:border-[#141413] text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer my-1.5"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#C6613F]" />
                    <span>Mis Proyectos ({myProjects.length})</span>
                  </button>
                </div>
              </div>
            )}

            {/* =====================================================================================
                1. ARCHIVOS Y CARPETAS (EL ESPACIO PRINCIPAL DEL PROYECTO)
               ===================================================================================== */}
            {effectiveTab === 'files' && activeProject && (
              <div className="space-y-6">
                {/* Beginner-Friendly 3-Step Visual Helper Card */}
                <div className="rounded-2xl border border-[#E6E4DD] bg-[#F3F1EC] p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-semibold text-[#141413]">
                      ¿Cómo añadir y editar archivos con tu grupo?
                    </h3>
                    <span className="font-mono text-xs text-[#5E5D59] bg-white px-3 py-1 rounded-lg border border-[#E6E4DD]">
                      Espacio usado: <strong className="text-[#141413]">{formatBytes(projectStorageBytes)}</strong> / 50 MB
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#5E5D59]">
                    <div className="rounded-xl bg-white border border-[#E6E4DD] p-3.5 flex items-start gap-3">
                      <span className="w-6 h-6 rounded-lg bg-[#FBEAE4] text-[#C6613F] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <p className="font-semibold text-[#141413] mb-0.5">Añade tu documento</p>
                        <p className="leading-relaxed">
                          Usa <strong>«Enlazar documento de Google»</strong> para pegar un enlace de Docs/Sheets/Slides o <strong>«Subir archivo»</strong> desde tu ordenador.
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#E6E4DD] p-3.5 flex items-start gap-3">
                      <span className="w-6 h-6 rounded-lg bg-[#FBEAE4] text-[#C6613F] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <p className="font-semibold text-[#141413] mb-0.5">Comparte el enlace con el grupo</p>
                        <p className="leading-relaxed">
                          Si un compañero no puede entrar al documento porque está privado en Google, pulsa <strong>«Cambiar enlace»</strong> en la tarjeta del archivo.
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#E6E4DD] p-3.5 flex items-start gap-3">
                      <span className="w-6 h-6 rounded-lg bg-[#FBEAE4] text-[#C6613F] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div>
                        <p className="font-semibold text-[#141413] mb-0.5">Descarga todo cuando terminéis</p>
                        <p className="leading-relaxed">
                          Pulsa <strong>«Descargar carpeta en .ZIP»</strong> para bajar todos los archivos y carpetas listos para entregar.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clear Action Toolbar */}
                <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={openCreateGoogleFileModal}
                      className="h-10 px-4 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                    >
                      <FilePlus2 className="w-4 h-4 shrink-0" />
                      <span>+ Enlazar documento de Google</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTriggerUpload('files')}
                      disabled={isSyncingDrive}
                      className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:bg-[#F3F1EC] hover:border-[#141413] text-[#141413] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4 text-[#C6613F] shrink-0" />
                      <span>Subir archivo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTriggerUpload('folder')}
                      disabled={isSyncingDrive}
                      className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:bg-[#F3F1EC] hover:border-[#141413] text-[#141413] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FolderUp className="w-4 h-4 text-[#C6613F] shrink-0" />
                      <span>Subir carpeta</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFolderModal(true)}
                      className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:bg-[#F3F1EC] hover:border-[#141413] text-[#141413] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FolderPlus className="w-4 h-4 text-[#2E6F40] shrink-0" />
                      <span>Nueva carpeta</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isExtractingZip}
                    onClick={() => {
                      const currentLabel =
                        folderBreadcrumbs[folderBreadcrumbs.length - 1]?.name ||
                        activeProject.name;
                      handleExtractFolderAsZip(currentFolderId, currentLabel);
                    }}
                    className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-white hover:bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors self-start lg:self-auto"
                  >
                    <Download className="w-4 h-4 text-[#C6613F] shrink-0" />
                    <span>
                      {isExtractingZip ? 'Preparando .ZIP...' : 'Descargar carpeta en .ZIP'}
                    </span>
                  </button>
                </div>

                {/* Breadcrumb Navigation Bar */}
                <div className="rounded-xl border border-[#E6E4DD] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-medium text-[#87867F] mr-1">Estás en:</span>
                    {folderBreadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={crumb.id}>
                        {idx > 0 && <ChevronRight className="w-4 h-4 text-[#87867F]" />}
                        <button
                          type="button"
                          onClick={() => setCurrentFolderId(crumb.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            currentFolderId === crumb.id
                              ? 'bg-[#FBEAE4] text-[#C6613F] font-semibold border border-[#D97757]/30'
                              : 'bg-[#FAF9F5] border border-[#E6E4DD] text-[#5E5D59] hover:text-[#141413]'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>

                  <span className="text-xs text-[#87867F]">
                    {visibleSubfolders.length} carpeta(s) · {visibleDocuments.length} archivo(s)
                  </span>
                </div>

                {/* Subfolders Grid */}
                {visibleSubfolders.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#87867F]">
                      Carpetas ({visibleSubfolders.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {visibleSubfolders.map((folder) => {
                        const filesInside = projectDocuments.filter(
                          (d) => d.folderId === folder.id
                        ).length;
                        const subfoldersInside = projectFolders.filter(
                          (f) => f.parentId === folder.id
                        ).length;
                        return (
                          <div
                            key={folder.id}
                            className="rounded-2xl border border-[#E6E4DD] bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-[#DEDAD0] transition-colors"
                          >
                            <div className="flex items-start gap-3.5">
                              <div className="w-11 h-11 rounded-xl border border-[#D97757]/30 bg-[#FBEAE4] flex items-center justify-center text-[#C6613F] shrink-0">
                                <Folder className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="font-display font-semibold text-base text-[#141413] truncate">
                                  {folder.name}
                                </h4>
                                <p className="text-xs text-[#5E5D59] mt-0.5">
                                  {filesInside} archivo(s)
                                  {subfoldersInside > 0
                                    ? ` · ${subfoldersInside} subcarpeta(s)`
                                    : ''}
                                </p>
                                <p className="text-[11px] text-[#87867F] mt-1">
                                  Creada por @{folder.createdBy}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2 border-t border-[#E6E4DD]">
                              <button
                                type="button"
                                onClick={() => setCurrentFolderId(folder.id)}
                                className="flex-1 h-9 rounded-lg bg-[#141413] hover:bg-[#2A2A28] text-white font-semibold text-xs cursor-pointer transition-colors"
                              >
                                Abrir carpeta
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExtractFolderAsZip(folder.id, folder.name)}
                                title="Descargar carpeta en .ZIP"
                                className="h-9 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-medium text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 text-[#C6613F]" />
                                <span>.ZIP</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFolder(folder)}
                                title="Eliminar carpeta"
                                className="h-9 w-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#87867F] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Uploaded Files Grid */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#87867F]">
                    Archivos en esta carpeta ({visibleDocuments.length})
                  </h3>

                  {visibleDocuments.length === 0 ? (
                    <div className="rounded-2xl border border-[#E6E4DD] bg-white p-10 text-center shadow-xs">
                      <div className="w-12 h-12 rounded-2xl border border-[#D97757]/30 bg-[#FBEAE4] text-[#C6613F] flex items-center justify-center mx-auto mb-3">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="font-display text-lg font-semibold text-[#141413] mb-1">
                        Todavía no hay archivos en esta carpeta
                      </p>
                      <p className="text-xs sm:text-sm text-[#5E5D59] mb-6 max-w-md mx-auto leading-relaxed">
                        Enlaza un documento compartido de Google Docs, Sheets o Slides o sube un archivo desde tu ordenador para empezar a trabajar con tu equipo.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={openCreateGoogleFileModal}
                          className="h-10 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                        >
                          <FilePlus2 className="w-4 h-4" />
                          <span>+ Enlazar documento de Google</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload('files')}
                          className="h-10 px-5 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-4 h-4 text-[#C6613F]" />
                          <span>Subir archivo desde mi ordenador</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {visibleDocuments.map((docItem) => {
                        const ext = (
                          docItem.extension ||
                          getFileExtension(docItem.title) ||
                          'bin'
                        ).toLowerCase();
                        const editorKind = getGoogleEditorKind(ext);
                        const editorLabel = getGoogleEditorLabel(editorKind);

                        return (
                          <div
                            key={docItem.id}
                            className="rounded-2xl border border-[#E6E4DD] bg-white p-5 shadow-xs flex flex-col justify-between gap-5 hover:border-[#DEDAD0] transition-colors"
                          >
                            <div>
                              {/* Top File Metadata */}
                              <div className="flex items-center justify-between text-xs pb-3 mb-3.5 border-b border-[#E6E4DD]">
                                <span className="font-mono font-semibold text-[#5E5D59] uppercase">
                                  Archivo .{ext.toUpperCase()}
                                </span>
                                <span className="font-mono text-[#87867F] tabular-nums">
                                  {formatBytes(docItem.sizeBytes || 45000)}
                                </span>
                              </div>

                              {/* File Icon & Title */}
                              <div className="flex items-start gap-3.5 mb-4">
                                {renderTechnicalFileIcon(docItem)}
                                <div className="min-w-0 flex-1">
                                  {canOpenInBuiltInViewer(docItem.title, docItem.extension) ? (
                                    <button
                                      type="button"
                                      onClick={() => setViewerDocItem(docItem)}
                                      className="text-left group cursor-pointer"
                                    >
                                      <h4 className="font-display font-semibold text-base sm:text-lg text-[#141413] group-hover:text-[#C6613F] transition-colors break-words">
                                        {docItem.title}
                                      </h4>
                                    </button>
                                  ) : (
                                    <h4 className="font-display font-semibold text-base sm:text-lg text-[#141413] break-words">
                                      {docItem.title}
                                    </h4>
                                  )}
                                  <p className="text-xs text-[#5E5D59] mt-0.5">
                                    {canOpenInBuiltInViewer(docItem.title, docItem.extension) ? (
                                      <span className="text-[#C6613F] font-medium">
                                        {isZipArchiveFile(docItem.title, docItem.extension)
                                          ? 'Puedes ver el contenido del .ZIP aquí mismo'
                                          : 'Puedes abrir y leer este archivo aquí mismo'}
                                      </span>
                                    ) : editorKind ? (
                                      <span className="text-[#2E6F40] font-medium">
                                        Se abre y edita en {editorLabel}
                                      </span>
                                    ) : (
                                      <span>Archivo descargable</span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              {/* Responsible Selector */}
                              <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] text-xs">
                                <span className="text-[#5E5D59] font-medium">Responsable:</span>
                                <select
                                  value={docItem.assigneeUsername}
                                  onChange={(e) =>
                                    handleChangeFileAssignee(docItem, e.target.value)
                                  }
                                  className="bg-transparent font-semibold text-[#141413] focus:outline-none cursor-pointer"
                                >
                                  {activeProject.authorizedUsernames.map((u) => (
                                    <option key={u} value={u} className="bg-white text-[#141413]">
                                      @{u}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Clear Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6E4DD]">
                              {canOpenInBuiltInViewer(docItem.title, docItem.extension) && (
                                <button
                                  type="button"
                                  onClick={() => setViewerDocItem(docItem)}
                                  className="flex-1 h-9 px-3 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>
                                    {isZipArchiveFile(docItem.title, docItem.extension)
                                      ? 'Ver contenido .ZIP'
                                      : 'Ver archivo'}
                                  </span>
                                </button>
                              )}

                              {editorKind ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenInGoogleEditor(docItem)}
                                    className="flex-1 h-9 px-3 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Abrir en {editorLabel}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLinkingDocItem(docItem);
                                      setLinkGoogleUrlInput(docItem.googleDocUrl || '');
                                    }}
                                    title="Cambiar o actualizar el enlace compartido de Google para que tus compañeros puedan entrar"
                                    className="h-9 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Link2 className="w-3.5 h-3.5 text-[#C6613F]" />
                                    <span>Cambiar enlace</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLinkingDocItem(docItem);
                                    setLinkGoogleUrlInput(docItem.googleDocUrl || '');
                                  }}
                                  title="Vincular o cambiar enlace compartido de Google Drive"
                                  className="h-9 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Link2 className="w-3.5 h-3.5 text-[#C6613F]" />
                                  <span>{docItem.googleDocUrl ? 'Cambiar enlace' : 'Añadir enlace'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleExtractSingleFile(docItem)}
                                className="h-9 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 text-[#2E6F40]" />
                                <span>Descargar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteDocument(docItem)}
                                title="Borrar archivo"
                                className="h-9 w-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#87867F] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =====================================================================================
                2. TAREAS DEL EQUIPO (INDIVIDUALES Y GRUPALES)
               ===================================================================================== */}
            {effectiveTab === 'tasks' && activeProject && (
              <div className="space-y-6">
                {/* Header & Single Create Task Button */}
                <div className="rounded-2xl border border-[#E6E4DD] bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#141413]">
                      Tareas del equipo ({taskMetrics.completed} de {taskMetrics.total} completadas)
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5D59] mt-1">
                      Crea tareas para un compañero concreto o elige <strong>«Todo el equipo»</strong> para asignar una tarea grupal a todos.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setNewTaskAssignee('all');
                      setShowTaskModal(true);
                    }}
                    className="h-10 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-auto shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Nueva tarea</span>
                  </button>
                </div>

                {/* Simple Filter Bar */}
                <div className="rounded-2xl border border-[#E6E4DD] bg-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Todas (${taskMetrics.total})` },
                        { id: 'pending', label: `Pendientes (${taskMetrics.pending})` },
                        { id: 'in_progress', label: `En curso (${taskMetrics.inProgress})` },
                        { id: 'completed', label: `Completadas (${taskMetrics.completed})` },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTaskStatusFilter(st.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          taskStatusFilter === st.id
                            ? 'bg-[#141413] text-white font-semibold'
                            : 'bg-[#FAF9F5] border border-[#E6E4DD] text-[#5E5D59] hover:text-[#141413]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#5E5D59]">Ver tareas de:</span>
                    <select
                      value={taskAssigneeFilter}
                      onChange={(e) => setTaskAssigneeFilter(e.target.value)}
                      className="h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#DEDAD0] text-xs font-medium text-[#141413] focus:outline-none focus:border-[#D97757]"
                    >
                      <option value="all">Todo el grupo</option>
                      <option value="group_only">Solo tareas grupales (Todo el equipo)</option>
                      {activeProject.authorizedUsernames.map((u) => (
                        <option key={u} value={u}>
                          @{u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tasks Grid */}
                {filteredTasks.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6E4DD] bg-white p-10 text-center space-y-3">
                    <p className="font-display text-base font-semibold text-[#141413]">
                      No hay tareas en esta vista
                    </p>
                    <p className="text-xs text-[#5E5D59]">
                      Pulsa «+ Nueva tarea» arriba a la derecha para organizar el trabajo del proyecto.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredTasks.map((task) => {
                      const isGroupTask =
                        task.assigneeUsername.toLowerCase().trim() === 'all' ||
                        task.assigneeUsername.toLowerCase().trim() === 'todos';
                      return (
                        <div
                          key={task.id}
                          className="rounded-2xl border border-[#E6E4DD] bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-[#DEDAD0] transition-colors"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs pb-3 mb-3.5 border-b border-[#E6E4DD]">
                              <span className="font-semibold inline-flex items-center gap-1.5">
                                {isGroupTask ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EBF5EE] text-[#2E6F40] border border-emerald-200">
                                    <Users className="w-3.5 h-3.5" />
                                    <span>Tarea grupal · Todo el equipo</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FBEAE4] text-[#C6613F]">
                                    Responsable: @{task.assigneeUsername}
                                  </span>
                                )}
                              </span>
                              <span className="text-[#87867F] font-mono">
                                Entrega: {task.dueDate}
                              </span>
                            </div>

                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateTaskStatus(
                                    task,
                                    task.status === 'completed' ? 'pending' : 'completed'
                                  )
                                }
                                title="Marcar como completada o pendiente"
                                className="mt-0.5 cursor-pointer shrink-0"
                              >
                                {task.status === 'completed' ? (
                                  <CheckCircle2 className="w-5 h-5 text-[#2E6F40]" />
                                ) : task.status === 'in_progress' ? (
                                  <CircleDot className="w-5 h-5 text-[#C6613F]" />
                                ) : (
                                  <Circle className="w-5 h-5 text-[#87867F]" />
                                )}
                              </button>
                              <div>
                                <h3
                                  className={`font-display font-semibold text-base ${
                                    task.status === 'completed'
                                      ? 'line-through text-[#87867F]'
                                      : 'text-[#141413]'
                                  }`}
                                >
                                  {task.title}
                                </h3>
                                {task.description && (
                                  <p className="text-xs sm:text-sm text-[#5E5D59] mt-1.5 leading-relaxed">
                                    {task.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-3 border-t border-[#E6E4DD]">
                            <select
                              value={task.status}
                              onChange={(e) =>
                                handleUpdateTaskStatus(task, e.target.value as TaskStatus)
                              }
                              className="flex-1 h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#DEDAD0] text-xs font-medium text-[#141413] focus:outline-none focus:border-[#D97757]"
                            >
                              <option value="pending">Estado: Pendiente</option>
                              <option value="in_progress">Estado: En curso</option>
                              <option value="completed">Estado: Completada</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task)}
                              title="Eliminar tarea"
                              className="h-9 w-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#87867F] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* =====================================================================================
                3. TABLÓN DE AVISOS DEL EQUIPO (+ REPOSITORIO GITHUB OPCIONAL)
               ===================================================================================== */}
            {effectiveTab === 'notices' && activeProject && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#E6E4DD] bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#141413]">
                      Tablón de Avisos del Grupo
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5D59] mt-1">
                      Deja notas importantes para tus compañeros o menciona a alguien con <strong>@usuario</strong> para enviarle una alerta.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() =>
                        setNoticeArchiveView((v) => (v === 'active' ? 'archived' : 'active'))
                      }
                      className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-xs font-semibold text-[#141413] cursor-pointer"
                    >
                      {noticeArchiveView === 'active' ? 'Ver archivados' : 'Ver avisos activos'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNoticeModal(true)}
                      className="h-10 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Publicar aviso</span>
                    </button>
                  </div>
                </div>

                {visibleNotices.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6E4DD] bg-white p-10 text-center space-y-2">
                    <p className="font-display text-base font-semibold text-[#141413]">
                      No hay avisos {noticeArchiveView === 'archived' ? 'archivados' : 'activos'}
                    </p>
                    <p className="text-xs text-[#5E5D59]">
                      Pulsa «+ Publicar aviso» para dejar un mensaje importante a todo el equipo.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visibleNotices.map((notice) => (
                      <div
                        key={notice.id}
                        className="rounded-2xl border border-[#E6E4DD] bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs pb-3 mb-3 border-b border-[#E6E4DD]">
                            <span
                              className={`px-2.5 py-0.5 rounded-md font-semibold ${
                                notice.priority === 'urgent'
                                  ? 'bg-red-50 text-[#B91C1C] border border-red-200'
                                  : notice.priority === 'important'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-[#FBEAE4] text-[#C6613F]'
                              }`}
                            >
                              {notice.priority === 'urgent'
                                ? 'Urgente'
                                : notice.priority === 'important'
                                  ? 'Importante'
                                  : 'Aviso'}
                            </span>
                            <span className="text-[#87867F]">
                              @{notice.authorUsername} ·{' '}
                              {new Date(notice.createdAt).toLocaleDateString('es-ES')}
                            </span>
                          </div>

                          <h3 className="font-display font-semibold text-lg text-[#141413] mb-1.5">
                            {notice.title}
                          </h3>
                          <p className="text-sm text-[#5E5D59] leading-relaxed whitespace-pre-wrap">
                            {notice.message}
                          </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E6E4DD]">
                          <button
                            type="button"
                            onClick={() => handleToggleArchiveNotice(notice)}
                            className="h-9 px-3.5 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-xs font-medium text-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {notice.archived ? (
                              <>
                                <ArchiveRestore className="w-3.5 h-3.5 text-[#2E6F40]" />
                                <span>Restaurar</span>
                              </>
                            ) : (
                              <>
                                <Archive className="w-3.5 h-3.5 text-[#C6613F]" />
                                <span>Archivar</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNotice(notice)}
                            title="Borrar aviso"
                            className="h-9 w-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#87867F] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Optional GitHub Repository Widget */}
                <GitHubRepoWidget
                  githubUrl={activeProject.githubUrl}
                  onSaveUrl={handleUpdateProjectGithubUrl}
                />
              </div>
            )}

            {/* =====================================================================================
                4. CAMBIAR O CREAR PROYECTO (MIS PROYECTOS + UNIRSE A PROYECTOS DE COMPAÑEROS)
               ===================================================================================== */}
            {effectiveTab === 'projects' && (
              <div className="space-y-8">
                {/* Section A: Mis Proyectos */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E6E4DD] bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#C6613F] block mb-1">
                        Tus espacios de trabajo
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#141413]">
                        Mis Proyectos ({myProjects.length} de {MAX_ACTIVE_PROJECTS})
                      </h2>
                      <p className="text-xs sm:text-sm text-[#5E5D59] mt-1">
                        Haz clic en cualquier proyecto para abrir sus archivos y tareas, o crea uno nuevo para tu grupo.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={openCreateProjectModal}
                      className="h-10 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-auto shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Crear nuevo proyecto</span>
                    </button>
                  </div>

                  {myProjects.length === 0 ? (
                    <div className="rounded-2xl border border-[#E6E4DD] bg-white p-10 text-center space-y-3">
                      <Folder className="w-8 h-8 text-[#C6613F] mx-auto" />
                      <p className="text-sm text-[#5E5D59]">
                        Todavía no estás en ningún proyecto. Crea uno nuevo arriba o únete al de tus compañeros aquí abajo.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {myProjects.map((proj) => {
                        const isSelected = activeProject?.id === proj.id;
                        const isOwner =
                          proj.ownerUsername.toLowerCase() === currentUser.username.toLowerCase();
                        return (
                          <div
                            key={proj.id}
                            className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-all ${
                              isSelected
                                ? 'border-[#D97757] bg-white ring-2 ring-[#D97757]/20 shadow-sm'
                                : 'border-[#E6E4DD] bg-white hover:border-[#DEDAD0] shadow-xs'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between text-xs pb-3 mb-3 border-b border-[#E6E4DD]">
                                <span className="font-semibold text-[#C6613F]">
                                  {proj.subject}
                                </span>
                                <span className="text-[#87867F]">
                                  Entrega: {new Date(proj.dueDate).toLocaleDateString('es-ES')}
                                </span>
                              </div>

                              <div className="flex items-start justify-between gap-2 mb-2">
                                <h3 className="font-display font-semibold text-lg text-[#141413]">
                                  {proj.name}
                                </h3>
                                {isSelected && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FBEAE4] text-[#C6613F] text-[11px] font-semibold shrink-0">
                                    Activo
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-[#5E5D59] leading-relaxed line-clamp-2 mb-3">
                                {proj.description}
                              </p>

                              <p className="text-xs text-[#87867F]">
                                Creador: <strong className="text-[#141413]">@{proj.ownerUsername}</strong> · {proj.authorizedUsernames.length} miembro(s)
                              </p>
                            </div>

                            <div className="flex items-center gap-2 pt-3 border-t border-[#E6E4DD]">
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectProject(proj);
                                  setActiveSection('files');
                                }}
                                className={`flex-1 h-9 rounded-lg font-semibold text-xs cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#D97757] hover:bg-[#C6613F] text-white'
                                    : 'bg-[#141413] hover:bg-[#2A2A28] text-white'
                                }`}
                              >
                                {isSelected ? 'Ver archivos del proyecto' : 'Abrir este proyecto'}
                              </button>

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProject(proj)}
                                  title="Eliminar proyecto"
                                  className="h-9 w-9 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#87867F] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section B: Explorar Proyectos de Compañeros */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E6E4DD] bg-white p-5 sm:p-6 shadow-xs space-y-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#5E5D59] block mb-1">
                        Directorio de la clase
                      </span>
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-[#141413]">
                        Unirse a proyectos de compañeros
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5E5D59] mt-0.5">
                        Busca el proyecto que haya creado tu compañero y únete con un clic.
                      </p>
                    </div>

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[#E6E4DD]">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-[#87867F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={exploreSearchQuery}
                          onChange={(e) => setExploreSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre del proyecto, asignatura o @compañero..."
                          className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'Todos' },
                            { id: 'open', label: 'Abiertos' },
                            { id: 'protected', label: 'Con contraseña' },
                            { id: 'others', label: 'De otros compañeros' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setExploreFilter(f.id)}
                            className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              exploreFilter === f.id
                                ? 'bg-[#141413] text-white font-semibold'
                                : 'border border-[#DEDAD0] bg-[#FAF9F5] text-[#5E5D59] hover:text-[#141413]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {exploredProjects.length === 0 ? (
                    <div className="rounded-2xl border border-[#E6E4DD] bg-white p-10 text-center space-y-2">
                      <Compass className="w-8 h-8 text-[#87867F] mx-auto" />
                      <p className="text-sm font-semibold text-[#141413]">
                        No se encontraron proyectos con este filtro
                      </p>
                      <p className="text-xs text-[#5E5D59] max-w-md mx-auto">
                        Prueba otra búsqueda o crea un proyecto nuevo arriba.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {exploredProjects.map((proj) => {
                        const isMember = isUserMemberOfProject(proj, currentUser);
                        const isSelected = activeProject?.id === proj.id;
                        return (
                          <div
                            key={proj.id}
                            className="rounded-2xl border border-[#E6E4DD] bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-[#DEDAD0] transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E6E4DD] text-xs">
                                <span className="font-semibold text-[#141413] truncate">
                                  Creado por @{proj.ownerUsername}
                                </span>
                                {proj.hasPassword ? (
                                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium shrink-0">
                                    <Lock className="w-3.5 h-3.5" />
                                    Con contraseña
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[#2E6F40] font-medium shrink-0">
                                    <Unlock className="w-3.5 h-3.5" />
                                    Abierto
                                  </span>
                                )}
                              </div>

                              <h3 className="font-display font-semibold text-lg text-[#141413] leading-snug mb-1">
                                {proj.name}
                              </h3>
                              <p className="text-xs font-medium text-[#C6613F] mb-2">{proj.subject}</p>
                              <p className="text-xs text-[#5E5D59] leading-relaxed line-clamp-2">
                                {proj.description || 'Proyecto colaborativo de clase.'}
                              </p>
                            </div>

                            <div className="space-y-3 pt-3 border-t border-[#E6E4DD]">
                              <div className="flex items-center justify-between text-xs text-[#87867F]">
                                <span className="inline-flex items-center gap-1.5">
                                  <Users className="w-3.5 h-3.5 text-[#C6613F]" />
                                  {proj.authorizedUsernames.length} miembro(s)
                                </span>
                                <span>
                                  Entrega: {new Date(proj.dueDate).toLocaleDateString('es-ES')}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectProject(proj);
                                  if (isMember) setActiveSection('files');
                                }}
                                className={`w-full h-9 rounded-lg font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                  isMember
                                    ? isSelected
                                      ? 'bg-[#D97757] text-white'
                                      : 'border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#141413]'
                                    : 'bg-[#141413] hover:bg-[#2A2A28] text-white'
                                }`}
                              >
                                {isMember ? (
                                  <>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                    <span>{isSelected ? 'Proyecto activo (Ver archivos)' : 'Abrir proyecto'}</span>
                                  </>
                                ) : proj.hasPassword ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>Unirse con contraseña</span>
                                  </>
                                ) : (
                                  <>
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>Unirse a este proyecto</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ==================== MODAL: AVISO INICIO DE SESIÓN CON GOOGLE REQUERIDO ==================== */}
      {googlePromptModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6E4DD]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl border border-[#D97757]/30 bg-[#FBEAE4] flex items-center justify-center text-[#C6613F] shrink-0">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-[#C6613F] uppercase block">
                    {googlePromptModal.isFirstTime
                      ? 'Conectar Google Drive'
                      : 'Cuenta de Google necesaria'}
                  </span>
                  <h3 className="font-display font-semibold text-base text-[#141413]">
                    {googlePromptModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGooglePromptModal((prev) => ({ ...prev, isOpen: false }))}
                className="p-1 text-[#87867F] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#5E5D59] leading-relaxed">
              {googlePromptModal.description}
            </p>

            <div className="space-y-2.5 pt-1">
              <GoogleSignInButton
                onClick={handleGoogleConnect}
                isLoading={isGoogleLoggingIn}
                label="Conectar mi cuenta de Google"
              />

              {googlePromptModal.onContinueLocal && googlePromptModal.continueLocalLabel && (
                <button
                  type="button"
                  onClick={() => googlePromptModal.onContinueLocal?.()}
                  className="w-full h-10 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-xs text-[#141413] font-semibold transition-colors cursor-pointer"
                >
                  {googlePromptModal.continueLocalLabel}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void cancelDesktopBrowserLogin();
                  setGooglePromptModal((prev) => ({ ...prev, isOpen: false }));
                }}
                className="w-full h-9 text-xs text-[#87867F] hover:text-[#141413] transition-colors cursor-pointer"
              >
                {googlePromptModal.isFirstTime ? 'Ahora no' : 'Cancelar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ENLAZAR DOCUMENTO DE GOOGLE DOCS / SHEETS / SLIDES ==================== */}
      {showCreateGoogleFileModal && activeProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4DD]">
              <div>
                <span className="text-[11px] font-semibold text-[#C6613F] uppercase block">
                  Documento compartido en vivo
                </span>
                <h3 className="font-display font-semibold text-lg text-[#141413]">
                  Enlazar documento de Google Docs, Sheets o Slides
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateGoogleFileModal(false)}
                className="p-1 text-[#87867F] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] p-3.5 text-xs text-[#5E5D59] space-y-1 leading-relaxed">
              <p className="font-semibold text-[#141413]">¿Cómo funciona?</p>
              <p>
                1. Abre tu documento en Google Docs, Sheets o Slides y pulsa el botón <strong>«Compartir»</strong> (arriba a la derecha).
              </p>
              <p>
                2. Elige <strong>«Cualquier persona con el enlace»</strong> (modo <strong>Editor</strong>), copia el enlace y pégalo aquí abajo.
              </p>
            </div>

            <form onSubmit={handleCreateGoogleLinkedFile} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  1. Pega aquí el enlace de compartir de Google (obligatorio)
                </label>
                <input
                  type="url"
                  required
                  value={newGoogleFileUrl}
                  onChange={(e) => handleGoogleFileUrlChange(e.target.value)}
                  placeholder="https://docs.google.com/document/d/.../edit?usp=sharing"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    2. Nombre del archivo
                  </label>
                  <input
                    type="text"
                    required
                    value={newGoogleFileName}
                    onChange={(e) => setNewGoogleFileName(e.target.value)}
                    placeholder="ej. Memoria del Proyecto"
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    3. Tipo de documento
                  </label>
                  <select
                    value={newGoogleFileKind}
                    onChange={(e) =>
                      setNewGoogleFileKind(e.target.value as 'docs' | 'sheets' | 'slides')
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  >
                    <option value="docs">Google Docs (Word / .docx)</option>
                    <option value="sheets">Google Sheets (Excel / .xlsx)</option>
                    <option value="slides">Google Slides (PowerPoint / .pptx)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Responsable inicial
                </label>
                <select
                  value={newGoogleFileAssignee}
                  onChange={(e) => setNewGoogleFileAssignee(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                >
                  {activeProject.authorizedUsernames.map((u) => (
                    <option key={u} value={u}>
                      @{u}
                    </option>
                  ))}
                </select>
              </div>

              {newGoogleFileError && (
                <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-[#B91C1C]">
                  {newGoogleFileError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateGoogleFileModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] hover:text-[#141413] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Guardar documento en el proyecto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CAMBIAR / VINCULAR ENLACE COMPARTIDO DE GOOGLE ==================== */}
      {linkingDocItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4DD]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FBEAE4] text-[#C6613F] flex items-center justify-center">
                  <Link2 className="w-4 h-4" />
                </div>
                <h3 className="font-display font-semibold text-base text-[#141413]">
                  Cambiar enlace compartido · «{linkingDocItem.title}»
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLinkingDocItem(null)}
                className="p-1 text-[#87867F] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] space-y-2 text-xs text-[#5E5D59]">
              <p className="font-semibold text-[#141413]">
                ¿Por qué mis compañeros no pueden entrar al archivo?
              </p>
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Cuando subes un archivo desde tu ordenador a Google Drive, por defecto se crea como <strong>Privado (Restringido)</strong>.
                </li>
                <li>
                  Ábrelo en Google, pulsa <strong className="text-[#141413]">Compartir</strong> arriba a la derecha y cámbialo a{' '}
                  <strong className="text-[#C6613F]">«Cualquier persona con el enlace» (Editor)</strong>.
                </li>
                <li>
                  Copia el nuevo enlace que te da Google y pégalo aquí abajo para que todos tus compañeros entren directamente.
                </li>
              </ol>

              {(linkingDocItem.googleDocId || linkingDocItem.googleDocUrl) && (
                <div className="pt-2">
                  <a
                    href={buildGoogleSharingHelperUrl(
                      linkingDocItem.googleDocId || '',
                      getGoogleEditorKind(
                        linkingDocItem.extension || getFileExtension(linkingDocItem.title)
                      ),
                      linkingDocItem.googleDocUrl
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6613F] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir «{linkingDocItem.title}» en Google ahora para cambiar sus permisos</span>
                  </a>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveLinkedGoogleUrl} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Nuevo enlace compartido de Google Docs / Sheets / Slides / Drive
                </label>
                <input
                  type="text"
                  required
                  value={linkGoogleUrlInput}
                  onChange={(e) => setLinkGoogleUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/document/d/.../edit?usp=sharing"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLinkingDocItem(null)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Guardar enlace para todo el grupo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DESBLOQUEAR PROYECTO CON CONTRASEÑA ==================== */}
      {passwordPromptProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4DD]">
              <h3 className="font-display font-semibold text-base text-[#141413]">
                Proyecto con contraseña
              </h3>
              <button
                type="button"
                onClick={() => setPasswordPromptProject(null)}
                className="p-1 text-[#87867F] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5E5D59] leading-relaxed">
              Escribe la contraseña que puso el creador de <strong className="text-[#141413]">{passwordPromptProject.name}</strong> para unirte:
            </p>
            <form onSubmit={handleUnlockProjectWithPassword} className="space-y-3">
              <input
                type="password"
                required
                value={projectPasswordInput}
                onChange={(e) => setProjectPasswordInput(e.target.value)}
                placeholder="Contraseña del proyecto"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
              />
              {projectPasswordError && (
                <p className="text-xs text-[#B91C1C] font-medium">{projectPasswordError}</p>
              )}
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
              >
                Entrar al proyecto
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREAR / CONFIGURAR PROYECTO ==================== */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4DD]">
              <h3 className="font-display font-semibold text-lg text-[#141413]">
                {editingProject ? 'Invitar compañeros y configurar proyecto' : 'Crear nuevo proyecto'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="p-1 text-[#87867F] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Nombre del proyecto
                </label>
                <input
                  type="text"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="ej. Práctica Redes Linux"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    Asignatura
                  </label>
                  <input
                    type="text"
                    value={projSubject}
                    onChange={(e) => setProjSubject(e.target.value)}
                    placeholder="ej. Sistemas Operativos"
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    Fecha de entrega
                  </label>
                  <input
                    type="date"
                    value={projDueDate}
                    onChange={(e) => setProjDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Descripción breve
                </label>
                <textarea
                  rows={2}
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="¿De qué trata el trabajo?"
                  className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <UserInvitePicker
                allUsers={workspace?.users || []}
                currentUsername={currentUser.username}
                ownerUsername={editingProject ? editingProject.ownerUsername : currentUser.username}
                existingMemberUsernames={
                  editingProject ? editingProject.authorizedUsernames : [currentUser.username]
                }
                pendingInviteUsernames={
                  editingProject
                    ? (workspace?.invitations || [])
                        .filter(
                          (inv) => inv.projectId === editingProject.id && inv.status === 'pending'
                        )
                        .map((inv) => inv.toUsername)
                    : []
                }
                selectedUsers={selectedInviteUsers}
                canKickMembers={editingProject ? isProjectOwner(editingProject) : false}
                onKickMember={(uname) => {
                  if (editingProject) {
                    handleRemoveProjectMember(editingProject, uname);
                  }
                }}
                onAddUser={(u) =>
                  setSelectedInviteUsers((prev) =>
                    prev.some((x) => x.username.toLowerCase() === u.username.toLowerCase())
                      ? prev
                      : [...prev, u]
                  )
                }
                onRemoveUser={(uname) =>
                  setSelectedInviteUsers((prev) =>
                    prev.filter((x) => x.username.toLowerCase() !== uname.toLowerCase())
                  )
                }
              />
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1 inline-flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-[#C6613F]" />
                  <span>Repositorio de GitHub (opcional)</span>
                </label>
                <input
                  type="url"
                  value={projGithubUrl}
                  onChange={(e) => setProjGithubUrl(e.target.value)}
                  placeholder="https://github.com/usuario/repositorio"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] font-mono text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="text-xs text-[#5E5D59] flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={projHasPassword}
                    onChange={(e) => setProjHasPassword(e.target.checked)}
                    className="accent-[#D97757]"
                  />
                  <span>Pedir contraseña a quien quiera unirse sin invitación</span>
                </label>
              </div>
              {projHasPassword && (
                <input
                  type="text"
                  value={projPassword}
                  onChange={(e) => setProjPassword(e.target.value)}
                  placeholder="Escribe una contraseña para el proyecto"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Guardar proyecto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NUEVA CARPETA ==================== */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-[#141413] pb-2 border-b border-[#E6E4DD]">
              Crear nueva carpeta
            </h3>
            <form onSubmit={handleCreateFolder} className="space-y-3">
              <input
                type="text"
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nombre de la carpeta (ej. Capturas o Documentación)"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Crear carpeta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NUEVA TAREA ==================== */}
      {showTaskModal && activeProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-[#141413] pb-2 border-b border-[#E6E4DD]">
              Añadir nueva tarea al proyecto
            </h3>
            <form onSubmit={handleCreateTask} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  ¿Qué hay que hacer?
                </label>
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="ej. Redactar apartado de instalación del servidor"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Detalles adicionales (opcional)
                </label>
                <textarea
                  rows={2}
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  placeholder="Explica brevemente qué incluye esta tarea..."
                  className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    ¿Para quién es?
                  </label>
                  <select
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  >
                    <option value="all">Todo el equipo (Tarea grupal)</option>
                    {activeProject.authorizedUsernames.map((u) => (
                      <option key={u} value={u}>
                        Solo @{u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1">
                    Fecha límite
                  </label>
                  <input
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Guardar tarea
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NUEVO AVISO ==================== */}
      {showNoticeModal && activeProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-[#141413] pb-2 border-b border-[#E6E4DD]">
              Publicar aviso en el tablón
            </h3>
            <form onSubmit={handleCreateNotice} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Título del aviso
                </label>
                <input
                  type="text"
                  required
                  value={newNoticeTitle}
                  onChange={(e) => setNewNoticeTitle(e.target.value)}
                  placeholder="ej. Reunión mañana a las 17:00"
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Mensaje
                </label>
                <textarea
                  rows={3}
                  required
                  value={newNoticeMessage}
                  onChange={(e) => setNewNoticeMessage(e.target.value)}
                  placeholder="Escribe el mensaje para tu grupo..."
                  className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                />
              </div>
              {activeProject.authorizedUsernames.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#87867F]">Mencionar a:</span>
                  {activeProject.authorizedUsernames.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() =>
                        setNewNoticeMessage((prev) =>
                          prev.trim().length > 0 ? `${prev.trimEnd()} @${u} ` : `@${u} `
                        )
                      }
                      className="px-2.5 py-0.5 rounded-md border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#D97757] text-[11px] font-semibold text-[#C6613F] cursor-pointer"
                    >
                      @{u}
                    </button>
                  ))}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#141413] mb-1">
                  Importancia
                </label>
                <select
                  value={newNoticePriority}
                  onChange={(e) => setNewNoticePriority(e.target.value as NoticePriority)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAF9F5] border border-[#DEDAD0] text-xs text-[#141413] focus:outline-none focus:border-[#D97757]"
                >
                  <option value="normal">Aviso normal</option>
                  <option value="important">Importante</option>
                  <option value="urgent">Urgente</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs cursor-pointer"
                >
                  Publicar aviso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== SLIDE-OVER AUDIT LOG DRAWER ==================== */}
      <ActivityLogDrawer
        isOpen={showActivityDrawer}
        onClose={() => setShowActivityDrawer(false)}
        projectName={activeProject?.name || 'Proyecto'}
        activities={projectActivities}
      />

      {/* ==================== WINDOWS DESKTOP APP ONLY: WIDGETS & PC NOTIFICATIONS ==================== */}
      {isTauriDesktopApp() && (
        <DesktopAppModal
          isOpen={showDesktopAppModal}
          onClose={() => setShowDesktopAppModal(false)}
          prefs={desktopPrefs}
          onUpdatePrefs={handleUpdateDesktopPrefs}
          projects={workspace.projects || []}
          tasks={workspace.tasks || []}
          notices={workspace.notices || []}
          messages={workspace.messages || []}
          currentUsername={currentUser?.username || ''}
          onToggleTaskComplete={(task) => {
            void handleUpdateTaskStatus(task, 'completed');
          }}
          onJumpToSection={(section, projectId) => {
            if (projectId) setSelectedProjectId(projectId);
            setActiveSection(section as BentoSectionTab);
          }}
        />
      )}

      {/* ==================== BUILT-IN CODE / MARKDOWN / .ZIP VIEWER MODAL ==================== */}
      <CodeMarkdownViewerModal
        docItem={viewerDocItem}
        onClose={() => setViewerDocItem(null)}
      />

      {/* ==================== CONFIRMATION DIALOG ==================== */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#DEDAD0] bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-[#141413] pb-2 border-b border-[#E6E4DD]">
              {confirmDialog.title}
            </h3>
            <p className="text-xs text-[#5E5D59] leading-relaxed">{confirmDialog.description}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-xl border border-[#DEDAD0] bg-[#FAF9F5] text-xs font-semibold text-[#5E5D59] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => confirmDialog.onConfirm()}
                className={`px-4 py-2 rounded-xl font-semibold text-xs cursor-pointer ${
                  confirmDialog.isDanger
                    ? 'bg-[#B91C1C] hover:bg-red-800 text-white'
                    : 'bg-[#D97757] hover:bg-[#C6613F] text-white'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

