import { Divider, ScrollArea, Tooltip } from '@mantine/core';
import { Link } from 'react-router';
import { isNavItemActive, type NavSection } from '@/routes/config';

export function SidebarContent({
  sections,
  collapsed,
  pathname,
  onNavigate,
}: {
  sections: NavSection[];
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ScrollArea type="scroll" className="h-full" offsetScrollbars={false}>
      <div className="pb-4">
        {sections.map((section) => (
          <div key={section.label}>
            {collapsed ? (
              <Divider mx="md" my="sm" />
            ) : (
              <div className="ws-nav-section">{section.label}</div>
            )}
            <div className="px-2">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item, pathname);
                const link = (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-label={item.label}
                    className="ws-nav-item"
                    data-active={active || undefined}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                  >
                    <Icon size={18} stroke={1.75} className="ws-nav-icon" />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip key={item.to} label={item.label} position="right" withArrow>
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
