import CircularProgress from "@mui/material/CircularProgress";
import TaskCard from "./TaskCard";

const TaskBar = ({
  tasks = [],
  loading = false,
  error = "",
  onRetry,
  pendingTaskIds,
  activeTask,
  onSelectTask,
  onAddTaskClick,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  className,
}) => {

  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.completed === b.completed) return 0;
    return a.completed ? 1 : -1;
  });

  return (
    <aside className={`flex h-full w-full min-w-0 md:min-w-[280px] flex-col border-r-0 md:border-r border-[var(--border-color)] md:w-[40%] ${className || ""}`}>
      <div className="helix-scroll flex-1 overflow-y-auto p-2">
        <div className="flex flex-col gap-2">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12">
              <CircularProgress size={24} className="text-[var(--accent)]" />
              <p className="text-xs text-[var(--text-secondary)]">Loading tasks...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-center space-y-2">
              <p className="text-xs text-red-500">{error}</p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          ) : sortedTasks.length === 0 ? (
            <p className="text-center text-xs text-[var(--text-secondary)] py-8 italic">No tasks in this list.</p>
          ) : (
            sortedTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                selected={activeTask?.id === task.id}
                isPending={Boolean(pendingTaskIds?.has(task.id))}
                onSelectTask={onSelectTask}
                onToggleTask={onToggleTask}
                onEditTask={onEditTask}
                onDeleteTask={onDeleteTask}
              />
            ))
          )}
        </div>
      </div>

      <div className="border-t border-[var(--border-color)] p-2">
        <button
          onClick={onAddTaskClick}
          className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-medium text-white transition hover:opacity-90 active:scale-98 cursor-pointer"
        >
          + Add Task
        </button>
      </div>
    </aside>
  );
};

export default TaskBar