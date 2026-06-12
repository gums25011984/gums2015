import { IntlService } from '@progress/kendo-react-intl';

const DATE_FORMAT = 'yyyy-mm-dd hh:mm:ss.SSS';
const DATE_FALLBACK = '20/20/2020';
const intl = new IntlService('en');

export function parseOrderDate(value) {
  return intl.parseDate(value ? value.toString() : DATE_FALLBACK, DATE_FORMAT);
}

export const GRID_COLUMNS = [
  { field: 'customerID', width: '200px' },
  { field: 'orderDate', filter: 'date', format: '{0:D}', width: '300px' },
  { field: 'shipName', width: '280px' },
  { field: 'freight', filter: 'numeric', width: '200px' },
  { field: 'shippedDate', filter: 'date', format: '{0:D}', width: '300px' },
  { field: 'employeeID', filter: 'numeric', width: '200px' },
  { field: 'orderID', locked: true, filterable: false, title: 'ID', width: '90px' },
];

export const BUTTON_CLASS = 'k-button k-button-md k-rounded-md k-button-solid k-button-solid-primary';
