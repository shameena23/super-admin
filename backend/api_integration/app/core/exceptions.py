class ConnectorError(Exception):

    def __init__(
        self,
        message: str,
        error_code: str,
        status_code: int = 400,
        customer_status_code: int | None = None
    ):

        super().__init__(message)

        self.message = message
        self.error_code = error_code
        self.status_code = status_code
        self.customer_status_code = customer_status_code