import React, { useEffect, useState } from "react";

type Statut = "todo" | "in_progress" | "done";
type ImpactApi = "low" | "medium" | "meduim" | "high";
type Complexite = "low" | "medium" | "high";

interface Task {
  id: number;
  title: string;
  categorie: string;
  description: string;
  status: Statut;
  deadline: string | null;
  // priorityScore volontairement non affiché
  priorityScore?: number;
  priorityScoreByManager?: number;
  estimatedTime?: number;
  isBlocking: boolean;
  complexity: Complexite;
  impact: ImpactApi;
  dependencies: number[];   // ex: [32]
  assignedTo?: string;
  completedAt?: string | null;
  commentaire?: string | null;
  updatedAt?: string;
  createdAt?: string;
}

interface TasksTableProps {
  apiUrl: string;
  statusFilter?: Statut;
}

function fmtDate(d?: string | null) {
  if (!d) return "—";
  const dt = new Date(d);
  return isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("fr-FR");
}

function humanStatus(s: Statut) {
  return s === "todo" ? "À faire" : s === "in_progress" ? "En cours" : "Terminé";
}

function humanImpact(i: ImpactApi) {
  const norm = i === "meduim" ? "medium" : i;
  return norm === "low" ? "Faible" : norm === "high" ? "Élevé" : "Moyen";
}

export default function TaskTable({ apiUrl, statusFilter }: TasksTableProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    // si votre API supporte ?status=, ça filtre côté serveur; sinon on refiltrera côté client.
    const url = statusFilter ? `${apiUrl}?status=${encodeURIComponent(statusFilter)}` : apiUrl;

    fetch(url)
      .then((res) => res.json())
      .then((data: Task[]) => setTasks(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Erreur chargement tâches:", err))
      .finally(() => setLoading(false));
  }, [apiUrl, statusFilter]);

  const filtered = statusFilter ? tasks.filter((t) => t.status === statusFilter) : tasks;

  return (
    <table className="min-w-full text-sm">
      <thead className="bg-muted/50 text-muted-foreground">
        <tr>
          <th className="px-3 py-2 text-left font-medium">ID</th>
          <th className="px-3 py-2 text-left font-medium">Titre</th>
          <th className="px-3 py-2 text-left font-medium">Catégorie</th>
          <th className="px-3 py-2 text-left font-medium">Assigné</th>
          <th className="px-3 py-2 text-left font-medium">Statut</th>
          <th className="px-3 py-2 text-left font-medium">Échéance</th>
          <th className="px-3 py-2 text-left font-medium">Estim. (h)</th>
          <th className="px-3 py-2 text-left font-medium">Bloquante</th>
          <th className="px-3 py-2 text-left font-medium">Complexité</th>
          <th className="px-3 py-2 text-left font-medium">Impact</th>
          <th className="px-3 py-2 text-left font-medium">Dépendances</th>
          <th className="px-3 py-2 text-left font-medium">Commentaire</th>
          <th className="px-3 py-2 text-left font-medium">Créée le</th>
          <th className="px-3 py-2 text-left font-medium">MAJ le</th>
          <th className="px-3 py-2 text-left font-medium">Terminé le</th>
          {/* ❌ Pas de colonne priorityScore */}
        </tr>
      </thead>

      <tbody>
        {loading && (
          <tr>
            <td colSpan={15} className="px-3 py-6 text-center text-muted-foreground">
              Chargement…
            </td>
          </tr>
        )}

        {!loading && filtered.length === 0 && (
          <tr>
            <td colSpan={15} className="px-3 py-6 text-center text-muted-foreground">
              Aucune tâche.
            </td>
          </tr>
        )}

        {!loading &&
          filtered.map((t) => (
            <tr key={t.id} className="border-t">
              <td className="px-3 py-2">{t.id}</td>
              <td className="px-3 py-2 max-w-[260px] truncate" title={t.description}>
                {t.title}
              </td>
              <td className="px-3 py-2">{t.categorie || "—"}</td>
              <td className="px-3 py-2">{t.assignedTo || "—"}</td>
              <td className="px-3 py-2">{humanStatus(t.status)}</td>
              <td className="px-3 py-2">{fmtDate(t.deadline)}</td>
              <td className="px-3 py-2">{t.estimatedTime ?? "—"}</td>
              <td className="px-3 py-2">{t.isBlocking ? "Oui" : "Non"}</td>
              <td className="px-3 py-2">
                {t.complexity === "low" ? "Faible" : t.complexity === "high" ? "Élevée" : "Moyenne"}
              </td>
              <td className="px-3 py-2">{humanImpact(t.impact)}</td>
              <td className="px-3 py-2">
                {Array.isArray(t.dependencies) && t.dependencies.length > 0
                  ? t.dependencies.join(", ")
                  : "—"}
              </td>
              <td className="px-3 py-2 max-w-[240px] truncate" title={t.commentaire || ""}>
                {t.commentaire || "—"}
              </td>
              <td className="px-3 py-2">{fmtDate(t.createdAt || null)}</td>
              <td className="px-3 py-2">{fmtDate(t.updatedAt || null)}</td>
              <td className="px-3 py-2">{fmtDate(t.completedAt || null)}</td>
              {/* priorityScoreByManager: si tu veux l'afficher, ajoute une colonne ici */}
            </tr>
          ))}
      </tbody>
    </table>
  );
}
