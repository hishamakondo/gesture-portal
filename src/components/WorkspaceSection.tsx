import React, { useState, useEffect, useRef } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { 
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  writeBatch,
  doc
} from 'firebase/firestore';
import { 
  db, 
  auth, 
  firebaseConfig,
  hasFirebaseConfig,
  initAuth, 
  googleSignIn, 
  logout, 
  getAccessToken,
  OperationType,
  handleFirestoreError 
} from '../lib/firebase';

declare global {
  interface Window {
    gapi: any;
  }
}
declare const google: any;
import { 
  Lock, 
  Unlock, 
  FileSpreadsheet, 
  Calendar as CalendarIcon, 
  Mail, 
  CheckSquare, 
  FileText, 
  FolderOpen, 
  UserCheck, 
  CloudCheck, 
  CheckCircle,
  AlertCircle,
  Loader2,
  Trash2,
  ListRestart
} from 'lucide-react';
import { GestureType, GestureSource } from '../types';

interface WorkspaceSectionProps {
  activeGesture: GestureType;
  confidence: number;
  activeThemeName: string;
}

interface GestureLogRecord {
  id: string;
  gesture: string;
  confidence: number;
  source: string;
  activeTheme: string;
  createdAt: any;
  notes?: string;
}

export default function WorkspaceSection({
  activeGesture,
  confidence,
  activeThemeName
}: WorkspaceSectionProps) {
  // Authentication & Session state
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Firestore local history state
  const [logs, setLogs] = useState<GestureLogRecord[]>([]);
  const [isLogsLoading, setIsLogsLoading] = useState(false);

  // Email Recipient state
  const [emailRecipient, setEmailRecipient] = useState<string>('');

  // Picker loaded & open states
  const [pickerScriptLoaded, setPickerScriptLoaded] = useState(false);
  const [pickedFile, setPickedFile] = useState<{ name: string; url: string; size?: number } | null>(null);

  // Async process animation loaders for Workspace bento cards
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // 1. Initialize Auth listeners on mount
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        setAccessToken(token);
        setIsInitializing(false);
        if (user?.email) {
          setEmailRecipient(user.email);
        }
      },
      () => {
        setCurrentUser(null);
        setAccessToken(null);
        setIsInitializing(false);
      }
    );

    // Dynamic GAPI script injection for Google Drive Picker API
    const loadPickerScripts = () => {
      if (window.gapi) {
        setPickerScriptLoaded(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.type = 'text/javascript';
      script.onload = () => {
        window.gapi.load('picker', () => {
          setPickerScriptLoaded(true);
        });
      };
      document.body.appendChild(script);
    };

    loadPickerScripts();
    return () => unsubscribe();
  }, []);

  // 2. Refresh historic lists from Firestore whenever user context changes
  useEffect(() => {
    if (currentUser) {
      fetchGestureHistory();
    } else {
      setLogs([]);
    }
  }, [currentUser]);

  // Firestore reading
  const fetchGestureHistory = async () => {
    if (!currentUser || !db || !hasFirebaseConfig) return;
    setIsLogsLoading(true);
    const pathRef = `users/${currentUser.uid}/gestureLogs`;
    try {
      const q = query(
        collection(db, pathRef),
        orderBy('createdAt', 'desc'),
        limit(5)
      );
      const snapshot = await getDocs(q);
      const output: GestureLogRecord[] = [];
      snapshot.forEach((d) => {
        const item = d.data();
        output.push({
          id: d.id,
          gesture: item.gesture,
          confidence: item.confidence,
          source: item.source,
          activeTheme: item.activeTheme,
          createdAt: item.createdAt?.toDate ? item.createdAt.toDate() : item.createdAt,
          notes: item.notes
        });
      });
      setLogs(output);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, pathRef);
    } finally {
      setIsLogsLoading(false);
    }
  };

  // Google Login popup
  const handleConnect = async () => {
    setIsAuthLoading(true);
    setErrorMessage(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setCurrentUser(result.user);
        setAccessToken(result.accessToken);
        if (result.user.email) {
          setEmailRecipient(result.user.email);
        }
        setSuccessMessage('Holographic Workspace connected successfully.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Access connection failed.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Logout routine
  const handleDisconnect = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const confirmed = window.confirm('Disconnect your neural workspace link?');
      if (!confirmed) return;
      await logout();
      setCurrentUser(null);
      setAccessToken(null);
    } catch (err: any) {
      setErrorMessage('Disconnection failed.');
    }
  };

  // Firestore logging call
  const logGestureStateToFirebase = async () => {
    if (!currentUser || !db || !hasFirebaseConfig) return;
    setActionLoading(prev => ({ ...prev, firestoreLog: true }));
    setErrorMessage(null);
    setSuccessMessage(null);

    const pathRef = `users/${currentUser.uid}/gestureLogs`;
    try {
      await addDoc(collection(db, pathRef), {
        userId: currentUser.uid,
        gesture: activeGesture,
        confidence: confidence,
        source: activeGesture === "None" ? "none" : "camera",
        activeTheme: activeThemeName,
        createdAt: new Date(),
        notes: `Telemetry captured at live camera interface.`
      });
      setSuccessMessage(`Logged gesture state '${activeGesture}' to Firestore.`);
      await fetchGestureHistory();
    } catch (err: any) {
      handleFirestoreError(err, OperationType.CREATE, pathRef);
    } finally {
      setActionLoading(prev => ({ ...prev, firestoreLog: false }));
    }
  };

  // Firestore logs purger (Destructive check required)
  const clearFirebaseHistorySnapshot = async () => {
    if (!currentUser || !db || !hasFirebaseConfig) return;
    const confirmed = window.confirm('Are you sure you want to permanently erase your Firestore gesture history?');
    if (!confirmed) return;

    setActionLoading(prev => ({ ...prev, firestoreClear: true }));
    const pathRef = `users/${currentUser.uid}/gestureLogs`;
    try {
      const q = query(collection(db, pathRef));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      
      snapshot.forEach(docSnap => {
        batch.delete(docSnap.ref);
      });
      
      await batch.commit();
      setLogs([]);
      setSuccessMessage('Gesture stats successfully truncated inside Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, pathRef);
    } finally {
      setActionLoading(prev => ({ ...prev, firestoreClear: false }));
    }
  };

  // API Call helper
  const callWorkspaceAPI = async (
    endpoint: string, 
    options: RequestInit, 
    triggerName: string
  ): Promise<any> => {
    if (!accessToken) {
      throw new Error('Neural workspace is disconnected. Connect to authorize Workspace client.');
    }
    const headers = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    
    setActionLoading(prev => ({ ...prev, [triggerName]: true }));
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(endpoint, { ...options, headers });
      if (!response.ok) {
        const errorJson = await response.json();
        throw new Error(errorJson?.error?.message || `API error (${response.status})`);
      }
      return await response.json();
    } catch (err: any) {
      setErrorMessage(`${triggerName} Trigger: ${err.message}`);
      throw err;
    } finally {
      setActionLoading(prev => ({ ...prev, [triggerName]: false }));
    }
  };

  // 3. Gmail send integration
  const triggerGmailAutomation = async () => {
    if (!emailRecipient) {
      setErrorMessage('Please type a valid recipient address for the Gmail trigger.');
      return;
    }
    const confirmed = window.confirm(`Confirm: Send active Gesture telemetry report to ${emailRecipient} via Gmail API?`);
    if (!confirmed) return;

    const emailContent = [
      `To: ${emailRecipient}`,
      `Subject: Neural Gesture Portal Optical Activity Report`,
      `Content-Type: text/html; charset=utf-8`,
      `MIME-Version: 1.0`,
      ``,
      `<div style="font-family: sans-serif; background-color: #050b18; color: #f3f4f6; padding: 24px; border-radius: 12px; border: 1px solid #06b6d4;">`,
      `  <h2 style="color: #22d3ee; border-bottom: 2px solid #0891b2; padding-bottom: 8px;">Neural Portal Telemetry Link</h2>`,
      `  <p style="font-size: 14px;">Greetings, controller coordinates have successfully completed spatial hand landmark extraction.</p>`,
      `  <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px;">`,
      `    <tr style="background-color: rgba(6, 182, 212, 0.15);">`,
      `      <th style="padding: 10px; text-align: left; border: 1px solid rgba(6, 182, 212, 0.3);">METRIC</th>`,
      `      <th style="padding: 10px; text-align: left; border: 1px solid rgba(6, 182, 212, 0.3);">VALUE</th>`,
      `    </tr>`,
      `    <tr>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15);">ACTIVE GESTURE</td>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15); font-weight: bold; color: #22d3ee;">${activeGesture}</td>`,
      `    </tr>`,
      `    <tr>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15);">DETECTION CONFIDENCE</td>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15); font-family: monospace;">${(confidence * 100).toFixed(2)}%</td>`,
      `    </tr>`,
      `    <tr>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15);">HOLOGRAPHIC THEME</td>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15);">${activeThemeName}</td>`,
      `    </tr>`,
      `    <tr>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15);">CHANNEL STATUS</td>`,
      `      <td style="padding: 10px; border: 1px solid rgba(6, 182, 212, 0.15); color: #10b981;">CORE ONLINE</td>`,
      `    </tr>`,
      `  </table>`,
      `  <p style="font-size: 11px; color: #94a3b8; margin-top: 24px; text-align: center; border-t: 1px solid rgba(255,255,255,0.05); padding-top: 12px;">`,
      `    This is a real-time automated mail dispatched via your Gesture Portal authentication.`,
      `  </p>`,
      `</div>`
    ].join('\r\n');

    const base64Encoded = btoa(unescape(encodeURIComponent(emailContent)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    try {
      await callWorkspaceAPI(
        'https://gmail.googleapis.com/v1/users/me/messages/send',
        {
          method: 'POST',
          body: JSON.stringify({ raw: base64Encoded })
        },
        'gmail'
      );
      setSuccessMessage(`Email dispatched safely containing '${activeGesture}' telemetry!`);
    } catch {
      // Handled in callWorkspaceAPI wrapper
    }
  };

  // 4. Google Sheets log insertion integration
  const triggerSheetsAutomation = async () => {
    const sheetTitle = `Gesture Portal Journal - ${(new Date()).toLocaleDateString()}`;
    const confirmed = window.confirm(`Confirm: Generate a new Spreadsheet named "${sheetTitle}" inside Google Sheets to map active gesture history?`);
    if (!confirmed) return;

    try {
      // Step A: Create dynamic spreadsheet
      const sheetInfo = await callWorkspaceAPI(
        'https://sheets.googleapis.com/v4/spreadsheets',
        {
          method: 'POST',
          body: JSON.stringify({
            properties: { title: sheetTitle }
          })
        },
        'sheets'
      );

      const targetId = sheetInfo.spreadsheetId;
      const targetUrl = sheetInfo.spreadsheetUrl;

      // Step B: Write head logs in first rows
      const logRows = [
        ["Core Timestamp", "Aesthetic Theme", "Gesture Telemetry", "Confidence Scale", "Source Node"],
        [new Date().toISOString(), activeThemeName, activeGesture, confidence.toFixed(4), "optical_sensor_01"]
      ];

      await callWorkspaceAPI(
        `https://sheets.googleapis.com/v4/spreadsheets/${targetId}/values/Sheet1!A1:E2?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          body: JSON.stringify({ values: logRows })
        },
        'sheets'
      );

      setSuccessMessage(`Spreadsheet created! Spreadsheet ID: ${targetId}. Check logs.`);
      setPickedFile({
        name: sheetTitle,
        url: targetUrl
      });
    } catch {
      // Error printed via wrapper
    }
  };

  // 5. Google Calendar scheduling integration
  const triggerCalendarAutomation = async () => {
    const confirmed = window.confirm('Confirm: Book a "Gesture Portal Session" block on your Google Calendar starting now for 30 minutes?');
    if (!confirmed) return;

    const rightNow = new Date();
    const thirtyMinLater = new Date(rightNow.getTime() + 30 * 60 * 1000);

    const eventPayload = {
      summary: `Spatial Session Event: ${activeGesture}`,
      description: `Active gesture calibration session mapped from Space Gesture Portal under active background ${activeThemeName}.`,
      start: {
        dateTime: rightNow.toISOString()
      },
      end: {
        dateTime: thirtyMinLater.toISOString()
      },
      colorId: "7" // Peacock color
    };

    try {
      const result = await callWorkspaceAPI(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        {
          method: 'POST',
          body: JSON.stringify(eventPayload)
        },
        'calendar'
      );

      setSuccessMessage(`Meeting block pinned safely! Event: ${result.summary}.`);
    } catch {
      // Error printed via wrapper
    }
  };

  // 6. Google Forms designer integration
  const triggerFormsAutomation = async () => {
    const title = 'Spatial Interface Diagnostics Survey';
    const confirmed = window.confirm(`Confirm: Dynamically construct a diagnostic Questionnaire Form inside your Drive called "${title}"?`);
    if (!confirmed) return;

    try {
      const newForm = await callWorkspaceAPI(
        'https://forms.googleapis.com/v1/forms',
        {
          method: 'POST',
          body: JSON.stringify({
            info: { title: title, documentTitle: title }
          })
        },
        'forms'
      );

      const formId = newForm.formId;

      // Let's customize it by appending evaluation items
      await callWorkspaceAPI(
        `https://forms.googleapis.com/v1/forms/${formId}:batchUpdate`,
        {
          method: 'POST',
          body: JSON.stringify({
            requests: [
              {
                createItem: {
                  item: {
                    title: 'Evaluate the tracking accuracy of the computer vision model:',
                    questionItem: {
                      question: {
                        required: true,
                        choiceQuestion: {
                          type: 'RADIO',
                          options: [
                            { value: 'Excellent (Flawless frames)' },
                            { value: 'Good (Smooth flow)' },
                            { value: 'Poor (High latency)' }
                          ]
                        }
                      }
                    }
                  },
                  location: { index: 0 }
                }
              }
            ]
          })
        },
        'forms'
      );

      setSuccessMessage(`Form created safely! Form ID: ${formId}. Open Drive to edit.`);
      setPickedFile({
        name: title,
        url: newForm.responderUri
      });
    } catch {
      // Error printed via wrapper
    }
  };

  // 7. Google Tasks checklist integration
  const triggerTasksAutomation = async () => {
    const confirm = window.confirm(`Confirm: Append a task to calibrate your optical controller to Google Tasks?`);
    if (!confirm) return;

    try {
      const result = await callWorkspaceAPI(
        'https://tasks.googleapis.com/v1/lists/@default/tasks',
        {
          method: 'POST',
          body: JSON.stringify({
            title: `Portal Tuning: Optimize ${activeGesture.replace('_', ' ')} Gesture`,
            notes: `Auto-generated calibration todo. Mapped background theme color: ${activeThemeName}.`,
            due: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() // due in 2 days
          })
        },
        'tasks'
      );
      setSuccessMessage(`Google Task '${result.title}' successfully appended.`);
    } catch {
      // Error printed via wrapper
    }
  };

  // 8. Dynamic Native Google Drive Picker callback
  const triggerDrivePicker = () => {
    if (!accessToken) {
      setErrorMessage('Authorize Neural link to load files.');
      return;
    }
    if (!firebaseConfig.apiKey) {
      setErrorMessage('Firebase/Google Picker API key is not configured.');
      return;
    }
    if (!window.gapi) {
      setErrorMessage('Google APIs Client loading... retry in 1s.');
      return;
    }

    try {
      const picker = new google.picker.PickerBuilder()
        .addView(google.picker.ViewId.DOCS)
        .setOAuthToken(accessToken)
        .setDeveloperKey(firebaseConfig.apiKey)
        .setCallback((data: any) => {
          if (data[google.picker.Response.ACTION] === google.picker.Action.PICKED) {
            const doc = data[google.picker.Response.DOCUMENTS][0];
            setPickedFile({
              name: doc[google.picker.Document.NAME],
              url: doc[google.picker.Document.URL],
              size: doc[google.picker.Document.SIZE_BYTES]
            });
            setSuccessMessage(`File selected from GDrive: ${doc[google.picker.Document.NAME]}`);
          }
        })
        .build();
      picker.setVisible(true);
    } catch (err: any) {
      setErrorMessage(`Picker Error: ${err.message}`);
    }
  };

  return (
    <div className="w-full glass-panel rounded-2xl p-6 border border-cyan-500/15 flex flex-col gap-6">
      
      {/* SECTION HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-cyan-950/45">
        <div className="flex items-center gap-2">
          <div className="relative flex h-3 w-3">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${currentUser ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
            <span className={`relative inline-flex rounded-full h-3 w-3 ${currentUser ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
          </div>
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-white">
              Neural Workspace Desk
            </h3>
            <p className="font-mono text-[9px] text-slate-400">
              {currentUser ? 'SECURED LINK ESTABLISHED' : 'STANDBY MODE // LOCAL OVERWRITE ONLY'}
            </p>
          </div>
        </div>

        {/* Auth Buttons */}
        {isInitializing ? (
          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>SYNCING SESSION...</span>
          </div>
        ) : currentUser ? (
          <div className="flex items-center gap-2.5">
            <div className="flex flex-col text-right">
              <span className="font-mono text-[10px] text-emerald-400 font-bold tracking-wider">
                {currentUser.displayName || 'Neural Pilot'}
              </span>
              <span className="text-[8px] text-slate-500 tracking-wider">
                {currentUser.email}
              </span>
            </div>
            <button
              onClick={handleDisconnect}
              className="py-1 px-2 text-[8px] tracking-widest font-mono border border-red-500/30 bg-red-950/20 text-red-300 hover:bg-red-500 hover:text-white rounded transition-colors uppercase"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <button
            onClick={handleConnect}
            disabled={isAuthLoading}
            className="flex items-center gap-2 py-2 px-4 shadow-[0_0_15px_rgba(6,182,212,0.25)] border border-cyan-400 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950 rounded-xl font-mono text-[10px] font-bold tracking-widest uppercase transition-all duration-300 transform active:scale-95 disabled:opacity-50"
          >
            {isAuthLoading ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>PENDING...</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span>Initialize Workspace (Google Auth)</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* FEEDBACK LABELS */}
      {errorMessage && (
        <div className="p-3 bg-red-950/45 border border-red-500/30 rounded-xl flex items-start gap-2.5 text-xs text-red-200 select-none animate-fade-in">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="font-mono text-[10px] tracking-wide break-words">{errorMessage}</div>
        </div>
      )}

      {successMessage && (
        <div className="p-3 bg-emerald-950/45 border border-emerald-500/30 rounded-xl flex items-start gap-2.5 text-xs text-emerald-200 select-none animate-fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="font-mono text-[10px] tracking-wide">{successMessage}</div>
        </div>
      )}

      {/* DETECTOR MONITOR PANEL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* TELEMETRY ENGINE */}
        <div className="bg-slate-950/50 border border-slate-900 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[8px] tracking-[0.25em] text-cyan-400 uppercase">Input Feed state</span>
            <div className="flex justify-between items-center bg-slate-900/40 p-2 border border-slate-800/50 rounded-lg">
              <span className="text-[11px] font-bold text-slate-100 uppercase">{activeGesture === "None" ? "Ambient" : activeGesture}</span>
              <span className="font-mono text-[10px] text-cyan-400 font-bold">{(confidence * 100).toFixed(1)}%</span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans leading-relaxed mt-1">
              Connect your Workspace credentials, then single-click to dispatch gesture commands directly to Google APIs.
            </p>
          </div>

          <div className="flex gap-2 mt-4 pt-4 border-t border-slate-900/60">
            <button
              onClick={logGestureStateToFirebase}
              disabled={!currentUser || actionLoading.firestoreLog}
              className="flex-1 py-2 px-3 border border-cyan-500/30 bg-cyan-950/20 hover:bg-cyan-950/60 disabled:opacity-30 disabled:pointer-events-none text-cyan-300 rounded-lg font-mono text-[10px] uppercase font-semibold tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {actionLoading.firestoreLog ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <CloudCheck className="w-3.5 h-3.5" />
              )}
              <span>Commit to Firebase</span>
            </button>

            <button
              onClick={clearFirebaseHistorySnapshot}
              disabled={!currentUser || actionLoading.firestoreClear || logs.length === 0}
              className="py-2 px-2.5 border border-red-500/30 bg-red-950/10 hover:bg-red-950/35 disabled:opacity-20 disabled:pointer-events-none text-red-400 hover:text-red-300 rounded-lg transition-all flex items-center justify-center cursor-pointer"
              title="Truncate all logs"
            >
              {actionLoading.firestoreClear ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* FIRESTORE LOGS HISTORY COMPONENT */}
        <div className="bg-slate-950/50 border border-slate-900 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex justify-between items-center pb-2 border-b border-slate-900">
            <span className="font-mono text-[8px] tracking-[0.25em] text-cyan-400 uppercase">Firestore Journal History</span>
            <button 
              onClick={fetchGestureHistory} 
              disabled={!currentUser || isLogsLoading}
              className="text-[9px] text-slate-500 hover:text-slate-300 disabled:opacity-20 cursor-pointer"
              title="Refresh Logs"
            >
              <ListRestart className="w-3 h-3" />
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-1.5 mt-2 overflow-y-auto max-h-[110px] pr-1">
            {!currentUser ? (
              <div className="flex items-center justify-center h-full py-4 text-center select-none font-mono text-[9px] text-slate-500">
                Awaiting connection to read history.
              </div>
            ) : isLogsLoading ? (
              <div className="flex items-center justify-center h-full py-4 font-mono text-[9px] text-slate-400 gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />
                <span>RETRIEVING FROM CLOUD...</span>
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-6 text-[9px] font-mono text-slate-500">
                NO REGISTERED HISTORY FOUND. COMMIT A LOG TO LOG ENTRY.
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="py-1 px-2 bg-slate-900/40 border border-slate-900 rounded flex justify-between items-center text-[9px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="text-cyan-400">●</span>
                    <span className="text-slate-200 capitalize font-bold">{log.gesture.replace('_', ' ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{log.activeTheme}</span>
                    <span className="text-slate-400 font-bold">{(log.confidence * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* WORKSPACE OPERATIONS GRID (6 BENTO APIS!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-2">
        
        {/* CARD 1: GOOGLE SHEETS */}
        <button
          onClick={triggerSheetsAutomation}
          disabled={!currentUser || actionLoading.sheets}
          className="flex flex-col items-center justify-between p-4 bg-slate-950/40 border border-slate-900 hover:border-emerald-500/40 rounded-xl transition-all duration-300 cursor-pointer text-center group disabled:opacity-20 disabled:pointer-events-none min-h-[120px]"
        >
          <div className="p-2.5 bg-emerald-950/20 border border-emerald-500/30 rounded-lg text-emerald-400 group-hover:scale-110 transition-transform">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5 mt-2">
            <span className="font-mono text-[9px] text-emerald-400 font-extrabold tracking-widest uppercase">Sheets</span>
            <span className="text-[8px] text-slate-400 block leading-tight">Generate Log Sheet</span>
          </div>
        </button>

        {/* CARD 2: GOMEDICAL CALENDAR */}
        <button
          onClick={triggerCalendarAutomation}
          disabled={!currentUser || actionLoading.calendar}
          className="flex flex-col items-center justify-between p-4 bg-slate-950/40 border border-slate-900 hover:border-blue-500/40 rounded-xl transition-all duration-300 cursor-pointer text-center group disabled:opacity-20 disabled:pointer-events-none min-h-[120px]"
        >
          <div className="p-2.5 bg-blue-950/20 border border-blue-500/30 rounded-lg text-blue-400 group-hover:scale-110 transition-transform">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5 mt-2">
            <span className="font-mono text-[9px] text-blue-400 font-extrabold tracking-widest uppercase">Calendar</span>
            <span className="text-[8px] text-slate-400 block leading-tight">Schedule Block</span>
          </div>
        </button>

        {/* CARD 3: GMAIL DISPATCHER */}
        <div className="flex flex-col justify-between p-3 bg-slate-950/40 border border-slate-900 rounded-xl min-h-[120px] relative">
          <input 
            type="email" 
            placeholder="Recipient mail"
            value={emailRecipient}
            onChange={(e) => setEmailRecipient(e.target.value)}
            disabled={!currentUser}
            className="w-full text-[9px] font-mono bg-slate-900 border border-slate-800 disabled:opacity-30 rounded px-1.5 py-1 text-slate-200 outline-none focus:border-cyan-500 mb-1"
          />
          <button
            onClick={triggerGmailAutomation}
            disabled={!currentUser || actionLoading.gmail}
            className="w-full flex flex-col items-center py-1 bg-cyan-950/20 hover:bg-cyan-950/70 border border-cyan-500/20 rounded text-cyan-300 disabled:opacity-20 cursor-pointer"
          >
            <Mail className="w-4 h-4 mb-0.5" />
            <span className="font-mono text-[7px] font-bold tracking-widest">SEND EMAIL</span>
          </button>
        </div>

        {/* CARD 4: GOOGLE TASKS */}
        <button
          onClick={triggerTasksAutomation}
          disabled={!currentUser || actionLoading.tasks}
          className="flex flex-col items-center justify-between p-4 bg-slate-950/40 border border-slate-900 hover:border-purple-500/40 rounded-xl transition-all duration-300 cursor-pointer text-center group disabled:opacity-20 disabled:pointer-events-none min-h-[120px]"
        >
          <div className="p-2.5 bg-purple-950/20 border border-purple-500/30 rounded-lg text-purple-400 group-hover:scale-110 transition-transform">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5 mt-2">
            <span className="font-mono text-[9px] text-purple-400 font-extrabold tracking-widest uppercase">Tasks</span>
            <span className="text-[8px] text-slate-400 block leading-tight">Create Calibration Task</span>
          </div>
        </button>

        {/* CARD 5: GOOGLE FORMS */}
        <button
          onClick={triggerFormsAutomation}
          disabled={!currentUser || actionLoading.forms}
          className="flex flex-col items-center justify-between p-4 bg-slate-950/40 border border-slate-900 hover:border-violet-500/40 rounded-xl transition-all duration-300 cursor-pointer text-center group disabled:opacity-20 disabled:pointer-events-none min-h-[120px]"
        >
          <div className="p-2.5 bg-violet-950/20 border border-violet-500/30 rounded-lg text-violet-400 group-hover:scale-110 transition-transform">
            <FileText className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5 mt-2">
            <span className="font-mono text-[9px] text-violet-400 font-extrabold tracking-widest uppercase">Forms</span>
            <span className="text-[8px] text-slate-400 block leading-tight">Create Evaluation Form</span>
          </div>
        </button>

        {/* CARD 6: GOOGLE PICKER */}
        <button
          onClick={triggerDrivePicker}
          disabled={!currentUser || !pickerScriptLoaded}
          className="flex flex-col items-center justify-between p-4 bg-slate-950/40 border border-slate-900 hover:border-amber-500/40 rounded-xl transition-all duration-300 cursor-pointer text-center group disabled:opacity-20 disabled:pointer-events-none min-h-[120px]"
        >
          <div className="p-2.5 bg-amber-950/20 border border-amber-500/30 rounded-lg text-amber-400 group-hover:scale-110 transition-transform">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5 mt-2">
            <span className="font-mono text-[9px] text-amber-400 font-extrabold tracking-widest uppercase">Drive Picker</span>
            <span className="text-[8px] text-slate-400 block leading-tight">Pick Drive Files</span>
          </div>
        </button>

      </div>

      {/* PICKED FILE PREVIEW METRIC FOOTER */}
      {pickedFile && (
        <div className="bg-[#0b1424] border border-cyan-500/20 rounded-xl p-3 flex justify-between items-center text-[10px] font-mono shadow-[0_0_15px_rgba(5,11,24,0.5)]">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[8px] uppercase">Active Link</span>
            <span className="text-slate-200 font-semibold">{pickedFile.name}</span>
          </div>
          <a
            href={pickedFile.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-400 hover:underline hover:text-cyan-300"
          >
            VIEW IN NEW WINDOW &#8599;
          </a>
        </div>
      )}

    </div>
  );
}
