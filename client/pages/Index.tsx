import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Calendar,
  Brain,
  ListChecks,
  Clock,
  Flag,
  CheckCircle2,
  Trash2,
  Pencil,
  Bell,
  Users,
  Link2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";

import TaskTable from "@/components/ui/TasksTable";

// Modèle aligné sur l'exemple fourni
export type Statut = "todo" | "in_progress" | "done";
export type Niveau = "low" | "medium" | "high";

export interface Tache {
  id: number;
  title: string;
  categorie: string;
  description: string;
  status: Statut;
  deadline?: string; // ISO
  priorityScore: number; // calculé ou saisi
  priorityScoreByManager?: number; // saisi
  estimatedTime?: number; // en heures
  isBlocking: boolean;
  complexity: Niveau;
  impact: Niveau;
  dependencies: number[]; // ids
  assignedTo?: string;
  createdAt: number;
  subtasks?: { id: string; title: string; done: boolean }[];
}

const STORAGE_KEY = "tachesia.tasks";

function parseDeps(value: string): number[] {
  const v = value.trim();
  const cleaned = v.replace(/\[|\]/g, "");
  if (!cleaned) return [];
  return cleaned
    .split(/[,;\s]+/)
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n));
}

function fmtDate(d?: string) {
  if (!d) return "Sans échéance";
  try {
    return new Date(d).toLocaleDateString();
  } catch {
    return d;
  }
}

function computeAiScore(t: Tache) {
  const base = t.priorityScore ?? 0;
  const manager = t.priorityScoreByManager ?? 0;
  const prio = Math.max(base, manager);
  const now = Date.now();
  let dueBoost = 0;
  if (t.deadline) {
    const diff = new Date(t.deadline).getTime() - now;
    if (diff <= 0) dueBoost = 30; // en retard
    else dueBoost = Math.max(0, 20 - Math.floor(diff / (24 * 3600 * 1000))); // plus proche => plus haut
  }
  const impact = { low: 0, medium: 5, high: 12 }[t.impact];
  const complexityPenalty = { low: 0, medium: -3, high: -8 }[t.complexity];
  const blocking = t.isBlocking ? 10 : 0;
  return Math.round(prio + dueBoost + impact + complexityPenalty + blocking);
}

function suggestSubtasks(title: string, description?: string): string[] {
  const text = `${title} ${description ?? ""}`.toLowerCase();
  const out: string[] = [];
  if (/api|backend|service|endpoint/.test(text)) {
    //out.push("Lister les endpoints", "Écrire les tests", "Documenter l'API");
  }
  if (/ui|ux|design|figma|maquette/.test(text)) {
   // out.push("Créer la maquette", "Valider avec l'équipe", "Découper en composants");
  }
  if (/bug|fix|erreur|corriger/.test(text)) {
    //out.push("Reproduire", "Isoler la cause", "Corriger", "Tester");
  }
  if (!out.length) out.push("Définir l'objectif", "Découper en étapes");
  return Array.from(new Set(out)).slice(0, 6);
}

export default function Index() {
  const [tasks, setTasks] = useState<Tache[]>([]);
  const [tab, setTab] = useState<Statut>("todo");

  // Formulaire création
  const [fTitle, setFTitle] = useState("");
  const [fCategorie, setFCategorie] = useState("");
  const [fDescription, setFDescription] = useState("");
  const [fDeadline, setFDeadline] = useState<string>("");
  const [fPriority, setFPriority] = useState<number>(50);
  const [fPriorityMgr, setFPriorityMgr] = useState<number>(0);
  const [fEstimated, setFEstimated] = useState<number>(8);
  const [fIsBlocking, setFIsBlocking] = useState<boolean>(false);
  const [fComplexity, setFComplexity] = useState<Niveau>("medium");
  const [fImpact, setFImpact] = useState<Niveau>("medium");
  const [fDependencies, setFDependencies] = useState<string>("");
  const [fAssigned, setFAssigned] = useState<string>("");
  const [fCommentaire, setFCommentaire] = useState<string>("");

  // Edition
  const [editing, setEditing] = useState<Tache | null>(null);

  // Charger / enregistrer
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed: Tache[] = JSON.parse(raw).map((t: any) => normalize(t));
        setTasks(parsed);
      } catch {
        // ignore JSON errors
      }
    }
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  const stats = useMemo(() => ({
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
  }), [tasks]);

  const aiPlan = useMemo(() => {
    return tasks
      .filter((t) => t.status !== "done")
      .sort((a, b) => computeAiScore(b) - computeAiScore(a))
      .slice(0, 5);
  }, [tasks]);

  const alerts = useMemo(() => buildAlerts(tasks), [tasks]);

async function addTask() {
  if (!fTitle.trim()) return;

  const payload = {
    title: fTitle.trim(),
    categorie: fCategorie.trim(),
    description: fDescription.trim(),
    status: "todo", // valeur par défaut
    deadline: fDeadline || null,
    priorityScore: Number(fPriority) || 0,
    priorityScoreByManager: Number(fPriorityMgr) || 0,
    estimatedTime: Number(fEstimated) || 0,
    isBlocking: !!fIsBlocking,
    complexity: fComplexity,
    impact: fImpact,
    dependencies: parseDeps(fDependencies),
    assignedTo: fAssigned.trim() || null,
    commentaire: "", 
  };

  try {
    const res = await fetch("http://localhost:3000/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`Erreur API ${res.status}`);
    }

    const created = await res.json(); // la tâche renvoyée par ton backend
    setTasks((cur) => [created, ...cur]); // on met à jour le state avec la vraie tâche du backend
    resetForm();
  } catch (err) {
    console.error("Erreur création tâche:", err);
    alert("Impossible d’ajouter la tâche. Vérifie le backend.");
  }
}


  function resetForm() {
    setFTitle("");
    setFCategorie("");
    setFDescription("");
    setFDeadline("");
    setFPriority(50);
    setFPriorityMgr(0);
    setFEstimated(8);
    setFIsBlocking(false);
    setFComplexity("medium");
    setFImpact("medium");
    setFDependencies("");
    setFAssigned("");
  }

  function toggleDone(id: number) {
    setTasks((cur) =>
      cur.map((t) => (t.id === id ? { ...t, status: t.status === "done" ? "todo" : "done" } : t)),
    );
  }

  function changeStatus(id: number, s: Statut) {
    setTasks((cur) => cur.map((t) => (t.id === id ? { ...t, status: s } : t)));
  }

  function removeTask(id: number) {
    setTasks((cur) => cur.filter((t) => t.id !== id));
  }

  function genSubtasks(id: number) {
    setTasks((cur) =>
      cur.map((t) => {
        if (t.id !== id) return t;
        const proposals = suggestSubtasks(t.title, t.description);
        const exist = new Set(t.subtasks?.map((s) => s.title));
        const add = proposals
          .filter((p) => !exist.has(p))
          .map((p) => ({ id: crypto.randomUUID(), title: p, done: false }));
        return { ...t, subtasks: [...(t.subtasks || []), ...add] };
      }),
    );
  }

  function applyPlan() {
    const ids = aiPlan.map((t) => t.id).slice(0, 2);
    setTasks((cur) => cur.map((t) => (ids.includes(t.id) && t.status === "todo" ? { ...t, status: "in_progress" } : t)));
  }

  const list = (s: Statut) => tasks.filter((t) => t.status === s);

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/15 via-brand/10 to-transparent" />
        <div className="container mx-auto max-w-6xl py-10 md:py-14">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">Suivi des tâches avec IA</h1>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Créez, modifiez et priorisez vos tâches. L'assistant évalue la priorité et propose un plan.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge className="bg-primary/15 text-primary" variant="secondary">Rapide</Badge>
                <Badge className="bg-brand/15 text-brand-foreground">IA intégrée</Badge>
                <Badge variant="secondary">Local & privé</Badge>
              </div>
            </div>
            <div className="flex gap-3 text-sm">
              <div className="rounded-md border bg-card px-4 py-2">Total <span className="font-semibold">{stats.total}</span></div>
              <div className="rounded-md border bg-card px-4 py-2">À faire <span className="font-semibold">{stats.todo}</span></div>
              <div className="rounded-md border bg-card px-4 py-2">En cours <span className="font-semibold">{stats.in_progress}</span></div>
              <div className="rounded-md border bg-card px-4 py-2">Terminé <span className="font-semibold">{stats.done}</span></div>
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 md:grid-cols-12">
        {/* Formulaire création */}
        <Card className="md:col-span-8">
         <CardHeader>
  <CardTitle className="flex items-center gap-2 text-xl">
    <Plus className="h-5 w-5" /> Nouvelle tâche
  </CardTitle>
  <CardDescription>
    Renseignez les champs; la priorité IA se base sur vos entrées.
  </CardDescription>
</CardHeader>

<CardContent>
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {/* Titre */}
    <Input
      placeholder="Titre (ex: Implémenter l’API scoring)"
      value={fTitle}
      onChange={(e) => setFTitle(e.target.value)}
    />

    {/* Catégorie */}
    <Input
      placeholder="Catégorie (ex: backend, frontend, devops)"
      value={fCategorie}
      onChange={(e) => setFCategorie(e.target.value)}
    />

    {/* Description */}
    <Textarea
      className="sm:col-span-2"
      placeholder="Description (ex: finaliser les tests unitaires)"
      value={fDescription}
      onChange={(e) => setFDescription(e.target.value)}
    />

    {/* Deadline */}
    <div className="flex items-center gap-2">
      <Calendar className="h-4 w-4 text-muted-foreground" />
      <Input
        type="datetime-local"
        value={fDeadline}
        onChange={(e) => setFDeadline(e.target.value)}
      />
    </div>

    {/* Assigné */}
    <div className="flex items-center gap-2">
      <Users className="h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="Assignée à (ex: amine.benali)"
        value={fAssigned}
        onChange={(e) => setFAssigned(e.target.value)}
      />
    </div>

    {/* Score priorité IA */}
    <div className="flex items-center gap-2">
      <Flag className="h-4 w-4 text-muted-foreground" />
      <Input
        type="number"
        min={0}
        max={100}
        step={1}
        value={fPriority}
        onChange={(e) => setFPriority(Number(e.target.value))}
        placeholder="Score IA (0-100, ex: 85)"
      />
    </div>

    {/* Score priorité Manager */}
    <Input
      type="number"
      min={0}
      max={100}
      step={1}
      value={fPriorityMgr}
      onChange={(e) => setFPriorityMgr(Number(e.target.value))}
      placeholder="Score Manager (0-100, ex: 100)"
    />

    {/* Estimation en heures */}
    <Input
      type="number"
      min={0}
      step={1}
      value={fEstimated}
      onChange={(e) => setFEstimated(Number(e.target.value))}
      placeholder="Estimation (heures, ex: 30)"
    />

    {/* Complexité */}
    <select
      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      value={fComplexity}
      onChange={(e) => setFComplexity(e.target.value as Niveau)}
    >
      <option value="low">Complexité: faible</option>
      <option value="medium">Complexité: moyenne</option>
      <option value="high">Complexité: élevée</option>
    </select>

    {/* Impact */}
    <select
      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      value={fImpact}
      onChange={(e) => setFImpact(e.target.value as Niveau)}
    >
      <option value="low">Impact: faible</option>
      <option value="medium">Impact: moyen</option>
      <option value="high">Impact: élevé</option>
    </select>

    {/* Checkbox Bloquante */}
    <div className="flex items-center gap-2">
      <Checkbox
        id="blocking"
        checked={fIsBlocking}
        onCheckedChange={(v) => setFIsBlocking(!!v)}
      />
      <label htmlFor="blocking" className="text-sm text-muted-foreground">
        Bloquante
      </label>
    </div>

    {/* Dépendances */}
    <div className="sm:col-span-2 flex items-center gap-2">
      <Link2 className="h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="Dépendances (ex: 21,22,23)"
        value={fDependencies}
        onChange={(e) => setFDependencies(e.target.value)}
      />
    </div>

    {/* Commentaire (optionnel) */}
    <Textarea
      className="sm:col-span-2"
      placeholder="Commentaire (optionnel, ex: à revoir avec l'équipe QA)"
      value={fCommentaire}
      onChange={(e) => setFCommentaire(e.target.value)}
    />

    {/* Bouton Ajouter */}
    <div className="sm:col-span-2 flex justify-end">
      <Button onClick={addTask} className="w-full sm:w-auto">
        <Plus className="h-4 w-4" /> Ajouter
      </Button>
    </div>
  </div>
</CardContent>

        </Card>

        {/* Assistant IA */}
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl"><Brain className="h-5 w-5" /> Assistant IA</CardTitle>
            <CardDescription>Priorisation et plan du jour.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium">Plan de la journée</h3>
                  <Button variant="secondary" size="sm" onClick={applyPlan}><ListChecks className="mr-2 h-4 w-4" /> Appliquer</Button>
                </div>
                <ul className="space-y-2">
                  {aiPlan.length === 0 && <li className="text-sm text-muted-foreground">Aucune tâche à planifier.</li>}
                  {aiPlan.map((t) => (
                    <li key={t.id} className="flex items-center justify-between rounded-md border bg-card px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> {fmtDate(t.deadline)} <span>•</span> {t.categorie || "sans catégorie"}</p>
                      </div>
                      <Badge variant="secondary">Score {computeAiScore(t)}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Alertes */}
        
        <Card className="md:col-span-4">
          
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl"><Bell className="h-5 w-5" /> Alertes</CardTitle>
            <CardDescription>Échéances, blocages et dépendances.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {alerts.length === 0 && <li className="text-sm text-muted-foreground">Aucune alerte.</li>}
              {alerts.map((a) => (
                <li key={a.key} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <AlertTriangle className={`h-4 w-4 ${a.severity === "high" ? "text-destructive" : a.severity === "medium" ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="truncate">{a.message}</span>
                  </div>
                  <Badge variant="secondary">#{a.taskId}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        

        {/* Liste des tâches */}
        <Card className="md:col-span-8">
                    <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl"><ListChecks className="h-5 w-5" /> Vos tâches</CardTitle>
            <CardDescription>Filtrez par statut et mettez à jour votre progression.</CardDescription>
          </CardHeader>
              <Tabs value={tab} onValueChange={(v) => setTab(v as Statut)}>
              <TabsList>
                <TabsTrigger value="todo">À faire</TabsTrigger>
                <TabsTrigger value="in_progress">En cours</TabsTrigger>
                <TabsTrigger value="done">Terminé</TabsTrigger>
              </TabsList>
              <TabsContent value="todo">
                <TaskList elements={list("todo")} onToggle={toggleDone} onStatus={changeStatus} onDelete={removeTask} onGen={genSubtasks} onEdit={setEditing} />
              </TabsContent>
              <TabsContent value="in_progress">
                <TaskList elements={list("in_progress")} onToggle={toggleDone} onStatus={changeStatus} onDelete={removeTask} onGen={genSubtasks} onEdit={setEditing} />
              </TabsContent>
              <TabsContent value="done">
                <TaskList elements={list("done")} onToggle={toggleDone} onStatus={changeStatus} onDelete={removeTask} onGen={genSubtasks} onEdit={setEditing} />
              </TabsContent>
            </Tabs>
          <div  className="overflow-y-auto max-h-[400px]">
        <div className="min-w-[800px]"> 
    <TaskTable apiUrl="http://localhost:3000/api/tasks" statusFilter={tab} />
  </div>
    </div>
         </Card>
    

      {/* Dialog d'édition */}
      <EditDialog task={editing} onClose={() => setEditing(null)} onSave={(t) => {
        setTasks((cur) => cur.map((x) => (x.id === t.id ? normalize(t) : x)));
        setEditing(null);
      }} />
    </div>
    </div>
  );
}

function TaskList({
  elements,
  onToggle,
  onStatus,
  onDelete,
  onGen,
  onEdit,
}: {
  elements: Tache[];
  onToggle: (id: number) => void;
  onStatus: (id: number, s: Statut) => void;
  onDelete: (id: number) => void;
  onGen: (id: number) => void;
  onEdit: (t: Tache) => void;
}) {
  if (elements.length === 0) return <p className="text-sm text-muted-foreground">Aucune tâche.</p>;
  return (
    <ul className="space-y-3">
      {elements.map((t) => (
        <li key={t.id} className="rounded-md border bg-card p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <Checkbox checked={t.status === "done"} onCheckedChange={() => onToggle(t.id)} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium md:text-base">{t.title}</p>
                  {t.categorie && <Badge variant="secondary">{t.categorie}</Badge>}
                  <Badge variant="secondary">Score {computeAiScore(t)}</Badge>
                  {t.deadline && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"><Calendar className="h-3.5 w-3.5" /> {fmtDate(t.deadline)}</span>
                  )}
                  {t.assignedTo && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> {t.assignedTo}</span>
                  )}
                </div>
                {t.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.description}</p>}
                {!!t.subtasks?.length && (
                  <ul className="mt-3 space-y-1">
                    {t.subtasks.map((s) => (
                      <li key={s.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className={s.done ? "h-4 w-4 text-primary" : "h-4 w-4 text-muted-foreground"} /> {s.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="ghost" size="sm" title="Générer des sous-tâches" onClick={() => onGen(t.id)}><Brain className="h-4 w-4" /></Button>
              <select aria-label="Changer le statut" value={t.status} onChange={(e) => onStatus(t.id, e.target.value as Statut)} className="h-9 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="todo">À faire</option>
                <option value="in_progress">En cours</option>
                <option value="done">Terminé</option>
              </select>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" title="Modifier" onClick={() => onEdit(t)}><Pencil className="h-4 w-4" /></Button>
                </DialogTrigger>
              </Dialog>
              <Button variant="ghost" size="sm" title="Supprimer" onClick={() => onDelete(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function EditDialog({ task, onClose, onSave }: { task: Tache | null; onClose: () => void; onSave: (t: Tache) => void }) {
  const [local, setLocal] = useState<Tache | null>(task);
  useEffect(() => setLocal(task), [task]);
  if (!local) return null;
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Modifier la tâche #{local.id}</DialogTitle>
          <DialogDescription>Mettre à jour les informations, la priorité et l'échéance.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input value={local.title} onChange={(e) => setLocal({ ...local, title: e.target.value })} />
          <Input placeholder="Catégorie" value={local.categorie} onChange={(e) => setLocal({ ...local, categorie: e.target.value })} />
          <Textarea className="sm:col-span-2" value={local.description} onChange={(e) => setLocal({ ...local, description: e.target.value })} />
          <Input type="datetime-local" value={local.deadline ? local.deadline : ""} onChange={(e) => setLocal({ ...local, deadline: e.target.value || undefined })} />
          <Input placeholder="Assignée à" value={local.assignedTo ?? ""} onChange={(e) => setLocal({ ...local, assignedTo: e.target.value })} />
          <Input type="number" step={0.5} value={local.priorityScore} onChange={(e) => setLocal({ ...local, priorityScore: Number(e.target.value) })} placeholder="Score priorité" />
          <Input type="number" step={0.5} value={local.priorityScoreByManager ?? 0} onChange={(e) => setLocal({ ...local, priorityScoreByManager: Number(e.target.value) })} placeholder="Score manager" />
          <Input type="number" step={1} value={local.estimatedTime ?? 0} onChange={(e) => setLocal({ ...local, estimatedTime: Number(e.target.value) })} placeholder="Estimation (h)" />
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={local.complexity} onChange={(e) => setLocal({ ...local, complexity: e.target.value as Niveau })}>
            <option value="low">Complexité: faible</option>
            <option value="medium">Complexité: moyenne</option>
            <option value="high">Complexité: élevée</option>
          </select>
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={local.impact} onChange={(e) => setLocal({ ...local, impact: e.target.value as Niveau })}>
            <option value="low">Impact: faible</option>
            <option value="medium">Impact: moyen</option>
            <option value="high">Impact: élevé</option>
          </select>
          <div className="flex items-center gap-2">
            <Checkbox id="blocking-edit" checked={local.isBlocking} onCheckedChange={(v) => setLocal({ ...local, isBlocking: !!v })} />
            <label htmlFor="blocking-edit" className="text-sm text-muted-foreground">Bloquante</label>
          </div>
          <Input className="sm:col-span-2" placeholder="Dépendances (ex: 32,33,34)" value={local.dependencies.join(",")} onChange={(e) => setLocal({ ...local, dependencies: parseDeps(e.target.value) })} />
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={local.status} onChange={(e) => setLocal({ ...local, status: e.target.value as Statut })}>
            <option value="todo">À faire</option>
            <option value="in_progress">En cours</option>
            <option value="done">Terminé</option>
          </select>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button onClick={() => onSave(local)}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function normalize(raw: any): Tache {
  const status: Statut = raw.status === "in_progress" || raw.status === "done" ? raw.status : "todo";
  const complexity: Niveau = raw.complexity === "high" || raw.complexity === "low" ? raw.complexity : raw.complexity === "meduim" ? "medium" : "medium";
  const impact: Niveau = raw.impact === "high" || raw.impact === "low" ? raw.impact : raw.impact === "medium" ? "medium" : "low";
  const deps: number[] = Array.isArray(raw.dependencies)
    ? raw.dependencies.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n))
    : typeof raw.dependencies === "string"
    ? parseDeps(raw.dependencies)
    : [];
  return {
    id: Number(raw.id) || Math.floor(Math.random() * 1000000),
    title: String(raw.title ?? ""),
    categorie: String(raw.categorie ?? ""),
    description: String(raw.description ?? ""),
    status,
    deadline: raw.deadline ? String(raw.deadline) : undefined,
    priorityScore: Number(raw.priorityScore ?? 0),
    priorityScoreByManager: raw.priorityScoreByManager != null ? Number(raw.priorityScoreByManager) : undefined,
    estimatedTime: raw.estimatedTime != null ? Number(raw.estimatedTime) : undefined,
    isBlocking: !!raw.isBlocking,
    complexity,
    impact,
    dependencies: deps,
    assignedTo: raw.assignedTo ? String(raw.assignedTo) : undefined,
    createdAt: Number(raw.createdAt ?? Date.now()),
    subtasks: Array.isArray(raw.subtasks)
      ? raw.subtasks.map((s: any) => ({ id: String(s.id ?? crypto.randomUUID()), title: String(s.title ?? s.titre ?? ""), done: !!(s.done ?? s.fait) }))
      : [],
  };
}

function buildAlerts(tasks: Tache[]) {
  type Alert = { key: string; taskId: number; severity: "low" | "medium" | "high"; message: string };
  const alerts: Alert[] = [];
  const map = new Map<number, Tache>(tasks.map((t) => [t.id, t]));
  const now = Date.now();
  for (const t of tasks) {
    if (t.status !== "done" && t.deadline) {
      const ts = new Date(t.deadline).getTime();
      if (ts < now) alerts.push({ key: `due-${t.id}` + ts, taskId: t.id, severity: "high", message: `Échéance dépassée pour "${t.title}"` });
      else if (ts - now < 24 * 3600 * 1000) alerts.push({ key: `due-soon-${t.id}` + ts, taskId: t.id, severity: "medium", message: `Échéance proche pour "${t.title}"` });
    }
    if (t.isBlocking && t.status !== "done") alerts.push({ key: `block-${t.id}` + t.isBlocking, taskId: t.id, severity: "high", message: `Tâche bloquante: "${t.title}"` });
    const unmet = (t.dependencies || []).filter((dep) => map.get(dep)?.status !== "done");
    if (unmet.length) alerts.push({ key: `dep-${t.id}` + unmet.join("-"), taskId: t.id, severity: "medium", message: `Dépendances non terminées (${unmet.join(", ")}) pour "${t.title}"` });
  }
  return alerts;
}
