"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ViewingRecordWithMovie } from "@/shared/domain";
import { RecordForm, today, type RecordFormPayload } from "../../RecordForm";

export function EditRecord({ id }: { id: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<ViewingRecordWithMovie | null>(null);
  const [todayValue, setTodayValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTodayValue(today());
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch(`/api/log/${id}`);
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "기록을 불러오지 못했습니다.");
        return;
      }
      setRecord(payload.record);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  async function save(payload: RecordFormPayload): Promise<string | null> {
    const response = await fetch(`/api/log/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (response.status === 401) {
      router.replace("/login");
      return null;
    }
    if (!response.ok) {
      const body = await response.json();
      return body.error ?? "수정하지 못했습니다.";
    }

    router.replace(`/log/${id}`);
    return null;
  }

  if (error) {
    return (
      <>
        <header className="screen-header">
          <span className="title">관람 기록 수정</span>
        </header>
        <main className="content">
          <p className="message message-error">{error}</p>
        </main>
      </>
    );
  }

  if (!record) {
    return (
      <>
        <header className="screen-header">
          <span className="title">관람 기록 수정</span>
        </header>
        <main className="content">
          <p className="empty">불러오는 중…</p>
        </main>
      </>
    );
  }

  return (
    <RecordForm
      movie={record.movie}
      maxDate={todayValue}
      title="관람 기록 수정"
      submitLabel="수정 저장"
      onBack={() => router.push(`/log/${id}`)}
      initial={{
        rating: record.rating,
        watchedOn: record.watchedOn,
        theater: record.theater,
        screeningFormat:
          record.channel.kind === "theater" ? record.channel.format : null,
        reviewBody: record.review?.body ?? "",
        containsSpoiler: record.review?.containsSpoiler ?? false,
        visibility: record.review?.visibility ?? "private",
      }}
      onSubmit={save}
    />
  );
}
