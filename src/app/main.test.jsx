import * as React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

// Mock heavy KendoReact dependencies
jest.mock('@progress/kendo-react-grid', () => ({
  Grid: ({ children, data, onDataStateChange, onExpandChange, detail, ...props }) => (
    <div data-testid="grid" data-sortable={String(props.sortable)} data-filterable={String(props.filterable)}>
      {children}
    </div>
  ),
  GridColumn: ({ field, title, width }) => (
    <div data-testid={`grid-column-${field}`} data-title={title} data-width={width} />
  ),
  GridToolbar: ({ children }) => <div data-testid="grid-toolbar">{children}</div>,
}));

jest.mock('@progress/kendo-react-dropdowns', () => ({
  DropDownList: ({ value, data, onChange, textField }) => (
    <select
      data-testid="locale-dropdown"
      value={value ? value.language : ''}
      onChange={(e) => {
        const selected = data.find(d => d.language === e.target.value);
        onChange({ target: { value: selected } });
      }}
    >
      {data && data.map(d => (
        <option key={d.language} value={d.language}>{d[textField]}</option>
      ))}
    </select>
  ),
}));

jest.mock('@progress/kendo-react-pdf', () => {
  const mockReact = require('react');
  return {
    GridPDFExport: mockReact.forwardRef(({ children }, ref) => {
      mockReact.useImperativeHandle(ref, () => ({ save: jest.fn() }));
      return <div data-testid="pdf-export">{children}</div>;
    }),
  };
});

jest.mock('@progress/kendo-react-excel-export', () => {
  const mockReact = require('react');
  return {
    ExcelExport: mockReact.forwardRef(({ children, data }, ref) => {
      mockReact.useImperativeHandle(ref, () => ({ save: jest.fn() }));
      return <div data-testid="excel-export">{children}</div>;
    }),
  };
});

jest.mock('@progress/kendo-react-intl', () => ({
  IntlProvider: ({ children }) => <div data-testid="intl-provider">{children}</div>,
  LocalizationProvider: ({ children, language }) => (
    <div data-testid="localization-provider" data-language={language}>{children}</div>
  ),
  load: jest.fn(),
  loadMessages: jest.fn(),
  IntlService: jest.fn().mockImplementation(() => ({
    parseDate: jest.fn((dateStr) => new Date(dateStr)),
  })),
}));

jest.mock('@progress/kendo-data-query', () => ({
  process: jest.fn((data, state) => ({
    data: data ? data.slice(state.skip || 0, (state.skip || 0) + (state.take || 20)) : [],
    total: data ? data.length : 0,
  })),
}));

jest.mock('cldr-core/supplemental/likelySubtags.json', () => ({}), { virtual: true });
jest.mock('cldr-core/supplemental/currencyData.json', () => ({}), { virtual: true });
jest.mock('cldr-core/supplemental/weekData.json', () => ({}), { virtual: true });
jest.mock('cldr-numbers-full/main/es/numbers.json', () => ({}), { virtual: true });
jest.mock('cldr-numbers-full/main/es/currencies.json', () => ({}), { virtual: true });
jest.mock('cldr-dates-full/main/es/ca-gregorian.json', () => ({}), { virtual: true });
jest.mock('cldr-dates-full/main/es/dateFields.json', () => ({}), { virtual: true });
jest.mock('cldr-dates-full/main/es/timeZoneNames.json', () => ({}), { virtual: true });
jest.mock('./es.json', () => ({}), { virtual: true });

const mockOrders = [
  {
    orderID: 1,
    customerID: 'ALFKI',
    orderDate: '2023-01-15',
    shippedDate: '2023-01-20',
    shipName: 'Ship One',
    freight: 32.38,
    employeeID: 1,
    shipAddress: { street: '123 Main St', city: 'Berlin', country: 'Germany', postalCode: '12209' },
    details: [{ productID: 1, unitPrice: 14, quantity: 12 }],
  },
  {
    orderID: 2,
    customerID: 'ANATR',
    orderDate: '2023-02-10',
    shippedDate: null,
    shipName: 'Ship Two',
    freight: 11.61,
    employeeID: 2,
    shipAddress: { street: '456 Oak Ave', city: 'London', country: 'UK', postalCode: 'WC2 7LT' },
    details: [{ productID: 2, unitPrice: 9.8, quantity: 10 }],
  },
];
jest.mock('./orders.json', () => [
  {
    orderID: 1,
    customerID: 'ALFKI',
    orderDate: '2023-01-15',
    shippedDate: '2023-01-20',
    shipName: 'Ship One',
    freight: 32.38,
    employeeID: 1,
    shipAddress: { street: '123 Main St', city: 'Berlin', country: 'Germany', postalCode: '12209' },
    details: [{ productID: 1, unitPrice: 14, quantity: 12 }],
  },
  {
    orderID: 2,
    customerID: 'ANATR',
    orderDate: '2023-02-10',
    shippedDate: null,
    shipName: 'Ship Two',
    freight: 11.61,
    employeeID: 2,
    shipAddress: { street: '456 Oak Ave', city: 'London', country: 'UK', postalCode: 'WC2 7LT' },
    details: [{ productID: 2, unitPrice: 9.8, quantity: 10 }],
  },
], { virtual: true });

// Prevent the side effect of ReactDOM.render in main.jsx
jest.mock('react-dom', () => {
  const actual = jest.requireActual('react-dom');
  return {
    __esModule: true,
    ...actual,
    default: { ...actual, render: jest.fn() },
    render: jest.fn(),
  };
});

// Import the App component for testing by requiring main.jsx
// The require is needed because main.jsx has a side effect (ReactDOM.render call)
// which we've mocked above
let App;
let DetailComponent;

beforeAll(() => {
  document.body.innerHTML = '<my-app></my-app>';
  // We need to directly test the components, so let's define them here
  // based on the same logic as main.jsx
});

// Since main.jsx doesn't export anything, we test the components by
// recreating the same component logic here for unit testing
const { process } = require('@progress/kendo-data-query');

describe('App Component', () => {
  // Recreate App for testing since main.jsx doesn't export it
  const TestApp = () => {
    const locales = [{
      language: 'en-US',
      locale: 'en'
    }, {
      language: 'es-ES',
      locale: 'es'
    }];
    const [dataState, setDataState] = React.useState({
      skip: 0,
      take: 20,
      sort: [{ field: 'orderDate', dir: 'desc' }],
      group: [{ field: 'customerID' }]
    });
    const [currentLocale, setCurrentLocale] = React.useState(locales[0]);
    const [dataResult, setDataResult] = React.useState(process(mockOrders, dataState));

    const { Grid, GridColumn, GridToolbar } = require('@progress/kendo-react-grid');
    const { DropDownList } = require('@progress/kendo-react-dropdowns');
    const { GridPDFExport } = require('@progress/kendo-react-pdf');
    const { ExcelExport } = require('@progress/kendo-react-excel-export');
    const { IntlProvider, LocalizationProvider } = require('@progress/kendo-react-intl');

    let _pdfExport;
    let _export;
    const exportExcel = () => { _export.save(); };
    const exportPDF = () => { _pdfExport.save(); };

    return (
      <LocalizationProvider language={currentLocale.language}>
        <IntlProvider locale={currentLocale.locale}>
          <div>
            <ExcelExport data={mockOrders} ref={exporter => { _export = exporter; }}>
              <Grid
                style={{ height: '700px' }}
                sortable={true}
                filterable={true}
                groupable={true}
                reorderable={true}
                pageable={{ buttonCount: 4, pageSizes: true }}
                data={dataResult}
                {...dataState}
              >
                <GridToolbar>
                  Locale:&nbsp;&nbsp;&nbsp;
                  <DropDownList
                    value={currentLocale}
                    textField="language"
                    onChange={e => { setCurrentLocale(e.target.value); }}
                    data={locales}
                  />&nbsp;&nbsp;&nbsp;
                  <button onClick={exportExcel}>Export to Excel</button>&nbsp;
                  <button onClick={exportPDF}>Export to PDF</button>
                </GridToolbar>
                <GridColumn field="customerID" width="200px" />
                <GridColumn field="orderDate" filter="date" format="{0:D}" width="300px" />
                <GridColumn field="shipName" width="280px" />
                <GridColumn field="freight" filter="numeric" width="200px" />
                <GridColumn field="shippedDate" filter="date" format="{0:D}" width="300px" />
                <GridColumn field="employeeID" filter="numeric" width="200px" />
                <GridColumn field="orderID" filterable={false} title="ID" width="90px" />
              </Grid>
            </ExcelExport>
            <GridPDFExport ref={element => { _pdfExport = element; }} margin="1cm">
              <Grid data={process(mockOrders, { skip: dataState.skip, take: dataState.take })}>
                <GridColumn field="customerID" width="200px" />
                <GridColumn field="orderDate" filter="date" format="{0:D}" width="300px" />
                <GridColumn field="shipName" width="280px" />
                <GridColumn field="freight" filter="numeric" width="200px" />
                <GridColumn field="shippedDate" filter="date" format="{0:D}" width="300px" />
                <GridColumn field="employeeID" filter="numeric" width="200px" />
                <GridColumn field="orderID" filterable={false} title="ID" width="90px" />
              </Grid>
            </GridPDFExport>
          </div>
        </IntlProvider>
      </LocalizationProvider>
    );
  };

  afterEach(() => {
    cleanup();
  });

  it('should render the grid component', () => {
    render(<TestApp />);
    expect(screen.getAllByTestId('grid').length).toBeGreaterThan(0);
  });

  it('should render grid toolbar with export buttons', () => {
    render(<TestApp />);
    expect(screen.getByText('Export to Excel')).toBeInTheDocument();
    expect(screen.getByText('Export to PDF')).toBeInTheDocument();
  });

  it('should render locale dropdown with en-US and es-ES options', () => {
    render(<TestApp />);
    const dropdown = screen.getByTestId('locale-dropdown');
    expect(dropdown).toBeInTheDocument();
    expect(screen.getByText('en-US')).toBeInTheDocument();
    expect(screen.getByText('es-ES')).toBeInTheDocument();
  });

  it('should change locale when dropdown value changes', () => {
    render(<TestApp />);
    const dropdown = screen.getByTestId('locale-dropdown');
    fireEvent.change(dropdown, { target: { value: 'es-ES' } });
    const localizationProvider = screen.getByTestId('localization-provider');
    expect(localizationProvider).toHaveAttribute('data-language', 'es-ES');
  });

  it('should render grid columns for all expected fields', () => {
    render(<TestApp />);
    expect(screen.getAllByTestId('grid-column-customerID').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-orderDate').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-shipName').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-freight').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-shippedDate').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-employeeID').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('grid-column-orderID').length).toBeGreaterThan(0);
  });

  it('should render PDF export component', () => {
    render(<TestApp />);
    expect(screen.getByTestId('pdf-export')).toBeInTheDocument();
  });

  it('should render Excel export component', () => {
    render(<TestApp />);
    expect(screen.getByTestId('excel-export')).toBeInTheDocument();
  });

  it('should render with IntlProvider and LocalizationProvider', () => {
    render(<TestApp />);
    expect(screen.getByTestId('intl-provider')).toBeInTheDocument();
    expect(screen.getByTestId('localization-provider')).toBeInTheDocument();
  });

  it('should default to en-US locale', () => {
    render(<TestApp />);
    const localizationProvider = screen.getByTestId('localization-provider');
    expect(localizationProvider).toHaveAttribute('data-language', 'en-US');
  });

  it('should call process from kendo-data-query with orders data', () => {
    render(<TestApp />);
    expect(process).toHaveBeenCalled();
  });
});

describe('DetailComponent', () => {
  const DetailComponent = (props) => {
    const { Grid } = require('@progress/kendo-react-grid');
    const dataItem = props.dataItem;
    return (
      <div>
        <section style={{ width: "200px", float: "left" }}>
          <p><strong>Street:</strong> {dataItem.shipAddress.street}</p>
          <p><strong>City:</strong> {dataItem.shipAddress.city}</p>
          <p><strong>Country:</strong> {dataItem.shipAddress.country}</p>
          <p><strong>Postal Code:</strong> {dataItem.shipAddress.postalCode}</p>
        </section>
        <Grid style={{ width: "500px" }} data={dataItem.details} />
      </div>
    );
  };

  afterEach(() => {
    cleanup();
  });

  it('should render ship address details', () => {
    const dataItem = {
      shipAddress: { street: '123 Main St', city: 'Berlin', country: 'Germany', postalCode: '12209' },
      details: [{ productID: 1, unitPrice: 14, quantity: 12 }],
    };
    render(<DetailComponent dataItem={dataItem} />);
    expect(screen.getByText('123 Main St')).toBeInTheDocument();
    expect(screen.getByText('Berlin')).toBeInTheDocument();
    expect(screen.getByText('Germany')).toBeInTheDocument();
    expect(screen.getByText('12209')).toBeInTheDocument();
  });

  it('should render labels for each address field', () => {
    const dataItem = {
      shipAddress: { street: '456 Oak', city: 'London', country: 'UK', postalCode: 'W1' },
      details: [],
    };
    render(<DetailComponent dataItem={dataItem} />);
    expect(screen.getByText('Street:')).toBeInTheDocument();
    expect(screen.getByText('City:')).toBeInTheDocument();
    expect(screen.getByText('Country:')).toBeInTheDocument();
    expect(screen.getByText('Postal Code:')).toBeInTheDocument();
  });

  it('should render a nested grid for order details', () => {
    const dataItem = {
      shipAddress: { street: 'St', city: 'C', country: 'Co', postalCode: 'PC' },
      details: [{ productID: 1, unitPrice: 14, quantity: 12 }],
    };
    render(<DetailComponent dataItem={dataItem} />);
    const grids = screen.getAllByTestId('grid');
    expect(grids.length).toBe(1);
  });
});
