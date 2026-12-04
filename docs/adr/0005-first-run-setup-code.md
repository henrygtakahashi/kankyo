# First run is claimed with a setup code from the container log

On first start, Kankyō generates a single-use setup code and writes it to the container log. The first-run screen requires that code before the login password can be created, so another device on the network can't claim the installation first. The code expires as soon as the password is created. Only someone with access to the host's logs can complete setup.
