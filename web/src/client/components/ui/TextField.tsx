import { useId, useState, type ComponentPropsWithRef } from "react";
import { Icon } from "./Icon";

export interface TextFieldProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  label: string;
  /** 화면 읽기 전용 라벨 (S1 처럼 안내 문장이 라벨 역할을 할 때) */
  hideLabel?: boolean;
  /** 비밀번호 칸 + 보기/숨기기 버튼 */
  password?: boolean;
  error?: string;
}

/** 입력칸: 기본 / 포커스 / 오류 / 비활성 (design/mockup/src/components/TextField.tsx) */
export function TextField({ label, hideLabel, password, error, disabled, className = "", ...rest }: TextFieldProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  const border = error ? "border-warn" : "border-control focus-within:border-ink";
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-caption font-semibold text-fg-muted"}>
        {label}
      </label>
      <div
        className={`flex min-h-(--sl-touch) items-center rounded-md border bg-bg transition-colors duration-(--sl-duration) ${border} ${
          disabled ? "border-line text-fg-subtle" : ""
        }`}
      >
        <input
          id={id}
          type={password && !show ? "password" : "text"}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-(--sl-touch) min-w-0 flex-1 bg-transparent px-3.5 text-input text-fg outline-none placeholder:text-fg-muted disabled:text-fg-subtle"
          {...rest}
        />
        {password && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            disabled={disabled}
            aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}
            aria-pressed={show}
            className="inline-flex size-(--sl-touch) shrink-0 items-center justify-center text-fg-muted hover:text-fg disabled:text-fg-subtle"
          >
            <Icon name={show ? "eye-off" : "eye"} size={20} />
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-caption font-semibold text-warn">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
    </div>
  );
}
