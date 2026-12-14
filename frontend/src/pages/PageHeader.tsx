import type { ReactNode } from "react";
import { Link } from "react-router";
import Trail from "./Trail";
import "./PageHeader.css";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="site-header">
      <Link className="brand" to="/">
        <img src="/favicon.svg" alt="" width="38" />
        AI Fitness Coach
      </Link>
      {children}
    </header>
  );
}

export function PageHeader({ title, children, logout }: {
  title: string;
  children?: ReactNode;
  logout?: () => void;
}) {
  return (
    <div className="page-heading">
      <SiteHeader>
        {logout ? (
          <button type="button" onClick={logout}>Log Out</button>
        ) : (
          <Link to="/dashboard">Back to Dashboard</Link>
        )}
      </SiteHeader>
      <div className="page-banner">
        <Trail />
        <div>
          <small className="eyebrow">AI-powered fitness</small>
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
