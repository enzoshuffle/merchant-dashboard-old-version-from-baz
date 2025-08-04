
import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BrandData } from '@/types/merchant';

interface BrandDataTableProps {
  brandName: string;
  data: BrandData[];
}

export const BrandDataTable: React.FC<BrandDataTableProps> = ({ brandName, data }) => {
  if (!data || data.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        No data available for {brandName}
      </div>
    );
  }

  // Get all unique column names from the data
  const allColumns = Array.from(
    new Set(data.flatMap(row => Object.keys(row)))
  );

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold mb-4 text-gray-800">
        {brandName} - Monthly Performance Data
      </h3>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {allColumns.map((column) => (
                <TableHead key={column} className="font-semibold min-w-[120px]">
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row, index) => (
              <TableRow key={index}>
                {allColumns.map((column) => (
                  <TableCell key={column}>
                    {row[column] !== undefined ? row[column].toString() : '-'}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
