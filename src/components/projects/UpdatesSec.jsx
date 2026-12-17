import { useState } from "react";
import Card3 from "../ui/Card3";
import CircularProgress from "@mui/material/CircularProgress";
import SeeMore from "../ui/SeeMore";

const UpdatesSec = ({ updates = [], loading = false, error = "", onRetry, onAddClick }) => {
  const [limit, setLimit] = useState(5);
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-(--border-color) p-2">
        <h2 className="p-3 text-center text-lg font-semibold text-(--accent)">
          Updates
        </h2>

        <button
          onClick={onAddClick}
          className="rounded-lg w-full bg-(--accent) p-2 text-white hover:opacity-90 transition active:scale-98"
        >
          Add an Update
        </button>
      </div>

      <div className="helix-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="flex justify-center p-4">
            <CircularProgress size={24} />
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-center space-y-2">
            <p className="text-xs text-red-500">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg bg-(--accent) px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        ) : updates.length === 0 ? (
          <p className="text-center text-sm text-[var(--text-secondary)] py-8">
            No updates yet.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              {updates.slice(0, limit).map((update) => (
                <Card3
                  key={update.id}
                  profile={`https://api.dicebear.com/7.x/initials/svg?seed=${update.user.username}`}
                  username={update.user.username}
                  action={update.action}
                  timestamp={
                    new Date(update.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    }) +
                    " - " +
                    new Date(update.createdAt).toLocaleDateString()
                  }
                  content={update.content}
                />
              ))}
            </div>
            {updates.length > limit && (
              <div className="flex justify-center py-2 mt-2">
                <SeeMore onClick={() => setLimit((prev) => prev + 5)} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default UpdatesSec;