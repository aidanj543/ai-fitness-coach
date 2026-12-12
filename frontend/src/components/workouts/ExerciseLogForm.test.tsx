import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../services/api";
import { createExerciseLog } from "../../services/exerciseLogs";
import type { ExerciseLogResponse } from "../../types/exerciseLog";
import ExerciseLogForm from "./ExerciseLogForm";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ token: "test-token" }),
}));

vi.mock("../../services/exerciseLogs", () => ({
  createExerciseLog: vi.fn(),
}));

const mockCreateExerciseLog = vi.mocked(createExerciseLog);
const savedLog: ExerciseLogResponse = {
  id: "log-1",
  workout_session_id: "session-1",
  exercise_name: "Squat",
  exercise_order: 2,
  set_number: 1,
  reps_completed: 8,
  weight_kg: "75.25",
};

function renderForm() {
  const onSaved = vi.fn();
  const onUnauthorized = vi.fn();
  render(
    <ExerciseLogForm
      sessionId="session-1"
      exerciseName="Squat"
      exerciseOrder={2}
      existingLogs={[]}
      onSaved={onSaved}
      onUnauthorized={onUnauthorized}
    />,
  );

  return {
    onSaved,
    onUnauthorized,
    reps: screen.getByRole("spinbutton", { name: "Completed reps" }),
    weight: screen.getByRole("spinbutton", { name: "Weight (kg)" }),
    saveButton: screen.getByRole<HTMLButtonElement>("button", { name: "Save Set" }),
  };
}

function enterWeightedSet({ reps, weight }: ReturnType<typeof renderForm>) {
  fireEvent.change(reps, { target: { value: "8" } });
  fireEvent.change(weight, { target: { value: "75.25" } });
}

function holdSave() {
  let resolveSave: (log: ExerciseLogResponse) => void = () => {};
  mockCreateExerciseLog.mockReturnValueOnce(
    new Promise<ExerciseLogResponse>((resolve) => {
      resolveSave = resolve;
    }),
  );
  return () => resolveSave(savedLog);
}

afterEach(() => {
  cleanup();
  mockCreateExerciseLog.mockReset();
});

describe("ExerciseLogForm", () => {
  it("saves valid reps and weight, calls onSaved, and clears the fields", async () => {
    mockCreateExerciseLog.mockResolvedValueOnce(savedLog);
    const form = renderForm();
    enterWeightedSet(form);

    await userEvent.setup().click(form.saveButton);

    expect(mockCreateExerciseLog).toHaveBeenCalledExactlyOnceWith("test-token", "session-1", {
      exercise_name: "Squat",
      exercise_order: 2,
      set_number: 1,
      reps_completed: 8,
      weight_kg: "75.25",
    });
    await waitFor(() => expect(form.onSaved).toHaveBeenCalledExactlyOnceWith(savedLog));
    expect(form.reps).toHaveValue(null);
    expect(form.weight).toHaveValue(null);
  });

  it("sends null for a blank weight", async () => {
    mockCreateExerciseLog.mockResolvedValueOnce({ ...savedLog, weight_kg: null });
    const form = renderForm();
    fireEvent.change(form.reps, { target: { value: "8" } });

    await userEvent.setup().click(form.saveButton);

    expect(mockCreateExerciseLog).toHaveBeenCalledExactlyOnceWith(
      "test-token",
      "session-1",
      expect.objectContaining({ reps_completed: 8, weight_kg: null }),
    );
  });

  it.each([
    { field: "reps", value: "-1", message: /whole number of reps/ },
    { field: "weight", value: "75.125", message: /up to two decimal places/ },
  ] as const)("rejects $field value $value", ({ field, value, message }) => {
    const form = renderForm();
    enterWeightedSet(form);
    fireEvent.change(form[field], { target: { value } });

    // Submit directly to exercise the handler's validation even without browser constraints.
    fireEvent.submit(form.saveButton.form!);

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(mockCreateExerciseLog).not.toHaveBeenCalled();
  });

  it("submits only once when two submit events arrive before React disables the button", async () => {
    const resolveSave = holdSave();
    const form = renderForm();
    enterWeightedSet(form);

    act(() => {
      fireEvent.submit(form.saveButton.form!);
      fireEvent.submit(form.saveButton.form!);
    });

    expect(mockCreateExerciseLog).toHaveBeenCalledTimes(1);
    expect(form.onSaved).not.toHaveBeenCalled();
    await act(async () => resolveSave());
    expect(form.onSaved).toHaveBeenCalledExactlyOnceWith(savedLog);
  });

  it("disables the Save Set button while the request is pending", async () => {
    const resolveSave = holdSave();
    const form = renderForm();
    enterWeightedSet(form);
    const user = userEvent.setup();

    await user.dblClick(form.saveButton);

    expect(screen.getByRole("button", { name: "Saving Set..." })).toBeDisabled();
    expect(mockCreateExerciseLog).toHaveBeenCalledTimes(1);

    await act(async () => resolveSave());
    expect(screen.getByRole("button", { name: "Save Set" })).toBeEnabled();
  });

  it("explains a 409 conflict and preserves the entered values", async () => {
    mockCreateExerciseLog.mockRejectedValueOnce(new ApiError(409, "Conflict"));
    const form = renderForm();
    enterWeightedSet(form);

    await userEvent.setup().click(form.saveButton);

    expect(await screen.findByRole("alert")).toHaveTextContent(/refresh the session/i);
    expect(form.reps).toHaveValue(8);
    expect(form.weight).toHaveValue(75.25);
    expect(form.onSaved).not.toHaveBeenCalled();
  });

  it("calls onUnauthorized when saving returns 401", async () => {
    mockCreateExerciseLog.mockRejectedValueOnce(new ApiError(401, "Unauthorized"));
    const form = renderForm();
    enterWeightedSet(form);

    await userEvent.setup().click(form.saveButton);

    await waitFor(() => expect(form.onUnauthorized).toHaveBeenCalledTimes(1));
    expect(form.onSaved).not.toHaveBeenCalled();
  });

  it("preserves entered values and allows retry after a failed request", async () => {
    mockCreateExerciseLog.mockRejectedValueOnce(new Error("Network failure"));
    const form = renderForm();
    enterWeightedSet(form);

    await userEvent.setup().click(form.saveButton);

    expect(await screen.findByRole("alert")).toHaveTextContent(/unable to save this set/i);
    expect(form.reps).toHaveValue(8);
    expect(form.weight).toHaveValue(75.25);
    expect(form.saveButton).toBeEnabled();
    expect(form.onSaved).not.toHaveBeenCalled();
  });
});
