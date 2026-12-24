import React from 'react';
import { Button, Dropdown, Menu } from '@grafana/ui';
import { exportList, type FileType } from '../import/exportList';
import { type ListFormat } from '../import/listFormat';
import { type DiagramObject } from '../mariner/diagramObjects';

interface Props<T> {
  format: ListFormat<T>;
  list: T[];
  /** Absent while they are not known. */
  objects?: readonly DiagramObject[];
}

const MIME_TYPES: Record<FileType, string> = { csv: 'text/csv', json: 'application/json' };

/** Downloads a list as a file that can be imported again. */
export const ExportMenu = <T extends { objectId: string }>({ format, list, objects }: Props<T>) => {
  const download = (type: FileType) => {
    const url = URL.createObjectURL(new Blob([exportList(format, type, list, objects)], { type: MIME_TYPES[type] }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${format.rowName.replace(' ', '-')}s.${type}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dropdown
      overlay={
        <Menu>
          <Menu.Item label="CSV" onClick={() => download('csv')} />
          <Menu.Item label="JSON" onClick={() => download('json')} />
        </Menu>
      }
    >
      {/* An empty list is filled from the objects, so it has to wait for them. */}
      <Button icon="download-alt" size="sm" variant="secondary" disabled={list.length === 0 && !objects}>
        Export
      </Button>
    </Dropdown>
  );
};
