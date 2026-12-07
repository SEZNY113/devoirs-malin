import {
  Check,
  Copy,
  Download,
  Globe,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { GRADES, type ChildProfile, type GradeLevel } from '../types';

interface HuaweiInstallPanelProps {
  profiles: ChildProfile[];
  activeProfile: ChildProfile;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string, grade: GradeLevel) => void;
  onUpdateGrade: (id: string, grade: GradeLevel) => void;
  onRemoveProfile: (id: string) => void;
}

export const HuaweiInstallPanel: React.FC<HuaweiInstallPanelProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onAddProfile,
  onUpdateGrade,
  onRemoveProfile,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState<GradeLevel>('CE2');
  const [hostedUrl, setHostedUrl] = useState(
    typeof window !== 'undefined' ? window.location.origin : 'https://votre-site.com'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanUrl = hostedUrl.trim() || 'https://votre-site.com';

  const androidSnippet = `// Extrait MainActivity.java (inclus dans android-webview/)
// Compatible Huawei ALE-L21 (Android 5.0+), sans Chrome ni compte Google
private static final String APP_URL = "${cleanUrl}";`;

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddProfile(newName, newGrade);
    setNewName('');
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
      {/* Column 1: Children Profiles (CE2 to 3ème) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            100 % local sur le téléphone · Aucun compte Google requis
          </p>
          <h2 className="text-lg font-bold text-slate-900">
            Profils des enfants (CE2 à 3ème)
          </h2>
        </div>

        <div className="space-y-2.5">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfile.id;
            return (
              <div
                key={profile.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectProfile(profile.id)}
                  className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {profile.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {profile.name}
                    </p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {profile.grade} · {profile.stars} étoiles ·{' '}
                      {profile.completedSessions} séries
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Classe de ${profile.name}`}
                    value={profile.grade}
                    onChange={(e) =>
                      onUpdateGrade(profile.id, e.target.value as GradeLevel)
                    }
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveProfile(profile.id)}
                      aria-label={`Supprimer ${profile.name}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleCreateProfile}
          className="border-t border-slate-100 pt-4 space-y-3"
        >
          <p className="text-xs font-semibold text-slate-700">
            Ajouter un enfant
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Prénom (ex : Lucas)"
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <select
              aria-label="Classe du nouvel enfant"
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value as GradeLevel)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </div>
        </form>
      </section>

      {/* Column 2: Self-hosting & APK without Chrome / Google Account */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Smartphone className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Huawei ALE-L21 · Sans Chrome · Sans compte Google
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Héberger & créer l’APK autonome
            </h2>
          </div>
        </div>

        {/* Zero Google Login Assurance */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>Aucune connexion Google pour les enfants</span>
          </div>
          <p className="text-xs leading-relaxed text-emerald-900">
            L’application ne demande aucun compte Google sur le téléphone. Seul votre serveur web garde la clé gratuite Google AI Studio (variable{' '}
            <code className="font-mono">GEMINI_API_KEY</code>) pour générer les exercices IA.
          </p>
        </div>

        {/* Step 1: Self-Hosting */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Globe className="h-4 w-4 text-blue-600 shrink-0" />
            <span>1. Héberger sur votre site (Render, Koyeb, VPS…)</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Un fichier <code className="font-mono">Dockerfile</code> prêt à l’emploi est inclus dans le projet. Déployez le dépôt avec la variable d’environnement{' '}
            <code className="font-mono">GEMINI_API_KEY</code> (ou lancez{' '}
            <code className="font-mono">npm run build && npm start</code> sur Node 22).
          </p>

          <div>
            <label
              htmlFor="hosted-url-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Adresse de votre site une fois hébergé :
            </label>
            <div className="flex items-center gap-2">
              <input
                id="hosted-url-input"
                type="url"
                value={hostedUrl}
                onChange={(e) => setHostedUrl(e.target.value)}
                placeholder="https://devoirs.mon-site.fr"
                className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void copyText(cleanUrl, 'url')}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedKey === 'url' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === 'url' ? 'Copié' : 'Copier'}
              </button>
            </div>
          </div>
        </div>

        {/* Step 2: Build pure WebView APK without Chrome */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            2. Obtenir le fichier .APK (sans Chrome sur le Huawei)
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            Puisque Chrome a été retiré, le projet inclut un dossier complet{' '}
            <code className="font-mono">android-webview/</code> (WebView Android 5.0+ pur, avec micro activé, sans Services Google) et un workflow automatique GitHub Actions :
          </p>
          <ol className="list-decimal pl-4 text-xs leading-relaxed text-slate-700 space-y-1.5">
            <li>
              <strong>Via GitHub (sans rien installer sur PC)</strong> : envoyez le projet sur GitHub, ouvrez l’onglet <em>Actions → Build Cahier Malin APK</em>, collez l’URL de votre site et téléchargez directement le fichier <code className="font-mono">app-debug.apk</code>.
            </li>
            <li>
              <strong>Via Android Studio / Gradle</strong> : modifiez l’URL dans{' '}
              <code className="font-mono">MainActivity.java</code> et compilez <code className="font-mono">assembleDebug</code>.
            </li>
            <li>
              <strong>Alternative navigateur léger</strong> : ouvrez simplement votre URL dans le navigateur Huawei, Firefox ou <em>Via Browser</em> et créez un raccourci sur l’écran d’accueil.
            </li>
          </ol>

          <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">
            {androidSnippet}
          </pre>

          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={() => void install()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              Installer directement sur cet appareil
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
