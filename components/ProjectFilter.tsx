import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { ProjectChoice } from "@/lib/new-session-context";
import { projectNameOf } from "@/lib/session-tree";

function label(project: ProjectChoice) {
  return project.alias || projectNameOf(project.root);
}

export function ProjectFilter({ projects, selected, pinned, onSelect, onPin }: {
  projects: readonly ProjectChoice[];
  selected: ProjectChoice | null;
  pinned: (key: string) => boolean;
  onSelect: (project: ProjectChoice | null) => void;
  onPin: (project: ProjectChoice, value: boolean) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const all = t("sidebar.allProjects");
  const title = selected ? label(selected) : all;
  const term = query.trim().toLowerCase();
  const matches = open ? projects.filter((p) => !term || (label(p) + " " + p.root).toLowerCase().includes(term)) : [];

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    function outside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function choose(project: ProjectChoice | null) {
    onSelect(project);
    close();
  }

  return (
    <div ref={container} className="project-filter"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
          close();
        }
      }}>
      <button type="button" ref={trigger} className="project-filter-trigger"
        title={selected?.root ?? all} aria-label={t("sidebar.selectProject") + " " + title}
        aria-expanded={open} data-filtered={!!selected}
        onClick={() => { setQuery(""); setOpen(!open); }}>
        <span>{title}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </button>
      {open && (
        <div className="project-filter-panel" role="group" aria-label={t("sidebar.selectProject")}>
          <input ref={search} type="search" value={query} placeholder={t("sidebar.searchProjects")}
            aria-label={t("sidebar.searchProjects")} onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && term && matches.length) choose(matches[0]);
            }} />
          <button type="button" className="project-filter-option" aria-pressed={!selected}
            onClick={() => choose(null)}>{all}</button>
          <div className="project-filter-list scrollbar-subtle">
            {matches.map((project) => {
              const favorite = pinned(project.key);
              const action = t(favorite ? "sidebar.unfavoriteProject" : "sidebar.favoriteProject");
              return (
                <div key={project.key} className="project-filter-row">
                  <button type="button" className="project-filter-option" title={project.root}
                    aria-pressed={selected?.key === project.key} onClick={() => choose(project)}>
                    <span>{label(project)}</span>
                    <small>{project.root}</small>
                  </button>
                  <button type="button" className="project-filter-star" title={action}
                    aria-label={action + " " + label(project)} aria-pressed={favorite}
                    onClick={() => onPin(project, !favorite)}>{favorite ? "★" : "☆"}</button>
                </div>
              );
            })}
            {!matches.length && <div className="project-filter-empty">{t("sidebar.noMatchingProjects")}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
